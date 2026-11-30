const { createClient } = require('@supabase/supabase-js');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MP_FETCH_TIMEOUT_MS = 10000;
const PAID_PLAN_KEYS = ['monthly', 'quarterly', 'annual'];

function parseJsonBody(rawBody) {
  if (typeof rawBody === 'string') {
    return JSON.parse(rawBody || '{}');
  }
  return rawBody && typeof rawBody === 'object' ? rawBody : {};
}

function extractBearerToken(req) {
  const authHeader = (req.headers && req.headers.authorization) || '';
  return authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
}

async function mpFetchJson(url, options = {}) {
  const resp = await fetch(url, {
    ...options,
    signal: AbortSignal.timeout(MP_FETCH_TIMEOUT_MS)
  });
  let data = null;
  try {
    data = await resp.json();
  } catch (err) {
    data = null;
  }
  return { ok: resp.ok, status: resp.status, data };
}

function isAlreadyRefundedResponse(status, data) {
  if (status !== 400 && status !== 409) return false;
  const msg = String((data && (data.message || data.error)) || '').toLowerCase();
  return msg.includes('already refunded') || msg.includes('fully refunded') || msg.includes('refund');
}

function isAlreadyCancelledResponse(status, data) {
  if (status !== 400 && status !== 409) return false;
  const msg = String((data && (data.message || data.error)) || '').toLowerCase();
  return msg.includes('already') || msg.includes('cancelled') || msg.includes('canceled');
}

async function issueMpPaymentRefund(paymentId, idempotencyKey, mpAccessToken) {
  const { ok, status, data } = await mpFetchJson(
    `https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}/refunds`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${mpAccessToken}`,
        'Content-Type': 'application/json',
        'X-Idempotency-Key': idempotencyKey
      },
      body: '{}'
    }
  );

  if (ok) {
    return { ok: true, refundId: data && data.id ? String(data.id) : null, alreadyRefunded: false };
  }
  if (isAlreadyRefundedResponse(status, data)) {
    return { ok: true, refundId: null, alreadyRefunded: true };
  }
  return { ok: false, status, data };
}

async function cancelMpPreapproval(preapprovalId, mpAccessToken) {
  const { ok, status, data } = await mpFetchJson(
    `https://api.mercadopago.com/preapproval/${encodeURIComponent(preapprovalId)}`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${mpAccessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ status: 'cancelled' })
    }
  );

  if (ok || isAlreadyCancelledResponse(status, data)) {
    return { ok: true };
  }
  return { ok: false, status, data };
}

async function findLatestApprovedPaymentId(userId, planType, mpAccessToken) {
  const candidates = [];
  if (PAID_PLAN_KEYS.includes(planType)) {
    candidates.push(planType);
  }
  for (const key of PAID_PLAN_KEYS) {
    if (!candidates.includes(key)) candidates.push(key);
  }

  for (const planKey of candidates) {
    const extRef = `${userId}:${planKey}`;
    const url =
      `https://api.mercadopago.com/v1/payments/search` +
      `?external_reference=${encodeURIComponent(extRef)}` +
      `&status=approved&sort=date_created&criteria=desc&limit=5`;

    const { ok, data } = await mpFetchJson(url, {
      method: 'GET',
      headers: { Authorization: `Bearer ${mpAccessToken}` }
    });
    if (!ok || !data || !Array.isArray(data.results)) continue;

    const match = data.results.find(
      p =>
        p &&
        p.id &&
        p.status === 'approved' &&
        String(p.external_reference || '').startsWith(`${userId}:`)
    );
    if (match) {
      return String(match.id);
    }
  }

  return null;
}

async function processMercadoPagoAction({ target, userId, ticketId, issueRefund, mpAccessToken }) {
  const mpRef = String(target.mp_preapproval_id || '').trim();
  let mode = 'local_only';
  let mpCancelled = false;
  let mpRefunded = false;
  let refundId = null;
  let refundNote = null;

  if (!mpRef) {
    if (issueRefund) {
      return {
        httpStatus: 400,
        error: 'Este usuario nao possui pagamento ou assinatura do Mercado Pago vinculada para estorno.'
      };
    }
    return { ok: true, mode, mpCancelled, mpRefunded, refundId, refundNote };
  }

  if (mpRef.startsWith('pay_')) {
    mode = 'pix_or_checkout';
    const paymentId = mpRef.slice(4).trim();
    if (!/^\d+$/.test(paymentId)) {
      return { httpStatus: 400, error: 'Identificador de pagamento Mercado Pago invalido.' };
    }

    if (issueRefund) {
      const idempKey = `refund-${ticketId || userId}-${paymentId}`;
      const refundRes = await issueMpPaymentRefund(paymentId, idempKey, mpAccessToken);
      if (!refundRes.ok) {
        console.error('Erro ao estornar pagamento no MP:', refundRes.status, refundRes.data);
        return {
          httpStatus: 502,
          error: 'Nao foi possivel concluir o estorno no Mercado Pago.',
          details: (refundRes.data && refundRes.data.message) || null
        };
      }
      mpRefunded = true;
      refundId = refundRes.refundId;
      if (refundRes.alreadyRefunded) {
        refundNote = 'Pagamento ja constava como estornado no Mercado Pago.';
      }
    }
    return { ok: true, mode, mpCancelled, mpRefunded, refundId, refundNote };
  }

  mode = 'preapproval';
  const cancelRes = await cancelMpPreapproval(mpRef, mpAccessToken);
  if (!cancelRes.ok) {
    console.error('Erro ao cancelar assinatura no MP:', cancelRes.status, cancelRes.data);
    return {
      httpStatus: 502,
      error: 'Nao foi possivel cancelar a assinatura recorrente no Mercado Pago.',
      details: (cancelRes.data && cancelRes.data.message) || null
    };
  }
  mpCancelled = true;

  if (issueRefund) {
    const lastPaymentId = await findLatestApprovedPaymentId(userId, target.plan_type, mpAccessToken);
    if (!lastPaymentId) {
      refundNote = 'Assinatura cancelada no Mercado Pago, mas nenhum pagamento aprovado elegivel foi encontrado para estorno automatico.';
      return { ok: true, mode, mpCancelled, mpRefunded: false, refundId: null, refundNote };
    }

    const idempKey = `refund-${ticketId || userId}-${lastPaymentId}`;
    const refundRes = await issueMpPaymentRefund(lastPaymentId, idempKey, mpAccessToken);
    if (!refundRes.ok) {
      console.error('Erro ao estornar ultimo pagamento da assinatura no MP:', refundRes.status, refundRes.data);
      return {
        httpStatus: 502,
        error: 'Assinatura cancelada, mas falhou ao estornar o pagamento no Mercado Pago.',
        details: (refundRes.data && refundRes.data.message) || null
      };
    }
    mpRefunded = true;
    refundId = refundRes.refundId;
    if (refundRes.alreadyRefunded) {
      refundNote = 'Ultimo pagamento da assinatura ja constava como estornado no Mercado Pago.';
    }
  }

  return { ok: true, mode, mpCancelled, mpRefunded, refundId, refundNote };
}

async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const mpAccessToken = process.env.MP_ACCESS_TOKEN;

  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey || !mpAccessToken) {
    return res.status(500).json({ error: 'Variaveis de ambiente obrigatorias nao configuradas no servidor.' });
  }

  let body;
  try {
    body = parseJsonBody(req.body);
  } catch (err) {
    return res.status(400).json({ error: 'Corpo da requisicao JSON invalido.' });
  }

  const userId = body && body.userId ? String(body.userId).trim() : '';
  const ticketId = body && body.ticketId ? String(body.ticketId).trim() : null;
  const issueRefund = body ? body.issueRefund : undefined;

  if (!UUID_RE.test(userId)) {
    return res.status(400).json({ error: 'userId invalido.' });
  }
  if (ticketId !== null && !UUID_RE.test(ticketId)) {
    return res.status(400).json({ error: 'ticketId invalido.' });
  }
  if (typeof issueRefund !== 'boolean') {
    return res.status(400).json({ error: 'issueRefund deve ser booleano.' });
  }

  try {
    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({ error: 'Token de autenticacao ausente.' });
    }

    const supabaseAnon = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false }
    });
    const { data: callerData, error: callerAuthErr } = await supabaseAnon.auth.getUser(token);
    if (callerAuthErr || !callerData || !callerData.user) {
      return res.status(401).json({ error: 'Sessao invalida ou expirada.' });
    }

    const callerId = callerData.user.id;
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false }
    });

    const { data: callerProfile, error: callerProfErr } = await supabaseAdmin
      .from('user_profiles')
      .select('id, role, is_master')
      .eq('id', callerId)
      .maybeSingle();

    if (callerProfErr) {
      console.error('Erro ao validar perfil do admin:', callerProfErr);
      return res.status(500).json({ error: 'Erro ao verificar permissoes de administrador.' });
    }
    if (!callerProfile || !(callerProfile.role === 'admin' || callerProfile.is_master === true)) {
      return res.status(403).json({ error: 'Acesso negado: privilegio de administrador necessario.' });
    }

    const { data: target, error: targetErr } = await supabaseAdmin
      .from('user_profiles')
      .select('id, role, is_master, plan_type, subscription_status, mp_preapproval_id')
      .eq('id', userId)
      .maybeSingle();

    if (targetErr) {
      console.error('Erro ao consultar usuario alvo:', targetErr);
      return res.status(500).json({ error: 'Erro ao consultar usuario alvo.' });
    }
    if (!target) {
      return res.status(404).json({ error: 'Usuario alvo nao encontrado.' });
    }
    if (target.is_master === true) {
      return res.status(403).json({ error: 'Acesso negado: o Admin Master nao pode ser cancelado ou estornado por este endpoint.' });
    }

    if (ticketId) {
      const { data: ticket, error: ticketErr } = await supabaseAdmin
        .from('support_tickets')
        .select('id, user_id, status')
        .eq('id', ticketId)
        .maybeSingle();

      if (ticketErr) {
        console.error('Erro ao consultar ticket:', ticketErr);
        return res.status(500).json({ error: 'Erro ao consultar solicitacao de atendimento.' });
      }
      if (!ticket) {
        return res.status(404).json({ error: 'Solicitacao de atendimento nao encontrada.' });
      }
      if (ticket.user_id !== userId) {
        return res.status(400).json({ error: 'Solicitacao nao pertence ao usuario informado.' });
      }
      if (ticket.status === 'cancelado_estornado') {
        return res.status(409).json({ error: 'Esta solicitacao ja foi finalizada com cancelamento/estorno.' });
      }
    }

    const mpOutcome = await processMercadoPagoAction({
      target,
      userId,
      ticketId,
      issueRefund,
      mpAccessToken
    });
    if (!mpOutcome.ok) {
      return res.status(mpOutcome.httpStatus || 502).json({
        error: mpOutcome.error,
        details: mpOutcome.details || null
      });
    }

    const nowIso = new Date().toISOString();
    const { error: updateUserErr } = await supabaseAdmin
      .from('user_profiles')
      .update({
        subscription_status: 'canceled',
        plan_type: 'none',
        access_exempt: false,
        expires_at: nowIso,
        subscription_updated_at: nowIso
      })
      .eq('id', userId);

    if (updateUserErr) {
      console.error('Erro ao revogar acesso do usuario no Supabase:', updateUserErr);
      return res.status(500).json({ error: 'Acao financeira processada, mas falhou ao atualizar o perfil no banco.' });
    }

    if (ticketId) {
      const { error: closeTicketErr } = await supabaseAdmin
        .from('support_tickets')
        .update({
          status: 'cancelado_estornado',
          resolved_by: callerId,
          resolved_at: nowIso,
          updated_at: nowIso
        })
        .eq('id', ticketId);

      if (closeTicketErr) {
        console.error('Erro ao encerrar ticket no Supabase:', closeTicketErr);
        return res.status(500).json({ error: 'Assinatura cancelada, mas falhou ao atualizar status do chamado.' });
      }

      const actionLabel = mpOutcome.mpRefunded
        ? `Cancelamento e estorno autorizados pelo gestor${mpOutcome.refundId ? ` (ID estorno MP: ${mpOutcome.refundId})` : ''}.`
        : 'Cancelamento da assinatura autorizado pelo gestor (sem estorno financeiro).';
      const auditMessage = mpOutcome.refundNote
        ? `${actionLabel} Observacao: ${mpOutcome.refundNote}`
        : actionLabel;

      const { error: msgErr } = await supabaseAdmin
        .from('ticket_messages')
        .insert({
          ticket_id: ticketId,
          sender_id: callerId,
          sender_role: 'admin',
          message: auditMessage
        });

      if (msgErr) {
        console.error('Aviso: falha ao registrar mensagem de auditoria no chamado:', msgErr);
      }
    }

    return res.status(200).json({
      ok: true,
      mode: mpOutcome.mode,
      mpCancelled: mpOutcome.mpCancelled,
      mpRefunded: mpOutcome.mpRefunded,
      refundId: mpOutcome.refundId,
      refundNote: mpOutcome.refundNote,
      expiresAt: nowIso
    });
  } catch (err) {
    console.error('admin-refund error:', err);
    return res.status(500).json({ error: 'Erro interno ao processar cancelamento/estorno.' });
  }
}

module.exports = handler;
