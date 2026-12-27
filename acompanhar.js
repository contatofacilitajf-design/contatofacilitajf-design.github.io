/* Situação do pedido para o cliente. O código fica depois do "#", que o navegador não envia a nenhum servidor junto com o endereço.
   A consulta (pedido_acompanhar) não devolve nome, telefone nem descrição. */
(function () {
  "use strict";
  var API = "https://xykztgmsdsztlljkruqx.supabase.co/rest/v1/rpc/pedido_acompanhar";
  var CHAVE = "sb_publishable_2LPpK6PqKvF9KZ4qhrBuoQ_un2wOKmm";
  var PASSOS = ["Pedido recebido", "Profissionais avisados", "Orçamento", "Serviço aceito", "Serviço concluído"];
  // [passo atual, título, explicação]
  var SIT = {
    novo: [0, "Recebemos o seu pedido", "Estamos procurando um profissional que faça esse serviço e atenda o seu bairro."],
    sem_prestador: [0, "Ainda não encontramos um profissional", "Nenhum profissional foi indicado até agora, e pode ser que não haja alguém disponível. Se quiser mudar o pedido ou cancelar, fale com a gente."],
    avisado: [1, "Avisamos profissionais sobre o seu pedido", "Ainda não há confirmação. Um profissional só está confirmado depois que responde e combina com você."],
    orcamento: [2, "Orçamento em andamento", "Você decide se aprova. Pedir não obriga a contratar."],
    aceito: [3, "Um profissional aceitou o pedido", "Combine o dia, a hora e o valor antes do serviço. O pagamento é direto ao profissional, quando o serviço ficar pronto."],
    feito: [4, "Serviço concluído", "Este pedido foi marcado como concluído. Se algo não estiver certo, fale com a gente."],
    encerrado: [-1, "Pedido encerrado", "Este pedido foi encerrado sem contratação pela Facilita JF. Se isso não estiver certo, fale com a gente."],
    cancelado: [-1, "Pedido cancelado", "Este pedido foi cancelado. Se ainda precisar do serviço, faça um novo pedido."]
  };
  var $ = function (id) { return document.getElementById(id); };
  var data = function (s) { return new Date(s).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }); };
  var vez = 0;

  function recado(texto, tentar) {
    $("titulo").textContent = "Acompanhar pedido";
    $("recado").textContent = texto; $("recado").hidden = false;
    $("pedido").hidden = true; $("cuidado").hidden = true;
    $("atualizar").hidden = !tentar; $("atualizar").textContent = "Tentar de novo";
    $("zap").href = "https://wa.me/5532988062217";
  }
  function mostrar(p) {
    var s = SIT[p.situacao] || SIT.novo;
    $("titulo").textContent = "Pedido nº " + p.numero;
    var d = $("dados"); d.textContent = "";
    [["Serviço", p.servico], ["Bairro", p.bairro], ["Para quando", p.quando], ["Pedido em", data(p.criado)]].forEach(function (x) {
      if (!x[1]) return;
      var l = document.createElement("span"), b = document.createElement("strong");
      b.textContent = x[1]; l.append(x[0] + ": ", b); d.append(l);
    });
    $("sit").textContent = s[1]; $("txt").textContent = s[2];
    $("quando").textContent = "Última mudança em " + data(p.atualizado);
    var o = $("passos"); o.textContent = ""; o.hidden = s[0] < 0;
    PASSOS.forEach(function (nome, i) {
      var li = document.createElement("li"), fim = s[0] === PASSOS.length - 1;
      li.textContent = nome;
      if (i < s[0] || (fim && i === s[0])) li.className = "feito";
      if (i === s[0]) { li.className += " atual"; li.setAttribute("aria-current", "step"); }
      o.append(li);
    });
    $("zap").href = "https://wa.me/5532988062217?text=" + encodeURIComponent("Olá! Quero falar sobre o meu pedido nº " + p.numero + ".");
    $("recado").hidden = true; $("pedido").hidden = false; $("cuidado").hidden = false;
    $("atualizar").hidden = false; $("atualizar").textContent = "Atualizar";
  }
  async function buscar() {
    var minha = ++vez, cod = location.hash.slice(1).toLowerCase();
    if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(cod)) return recado("Abra esta página pelo link que apareceu quando você fez o pedido. Se não tiver o link, fale com a gente no WhatsApp.", false);
    $("atualizar").disabled = true;
    try {
      var r = await fetch(API, { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json", apikey: CHAVE, Authorization: "Bearer " + CHAVE }, body: JSON.stringify({ p_codigo: cod }) });
      if (!r.ok) throw new Error(r.status);
      var p = await r.json();
      if (minha !== vez) return;
      if (p) mostrar(p); else recado("Não encontramos este pedido. O link pode estar incompleto ou o pedido foi encerrado há mais de 90 dias.", false);
    } catch (_) {
      if (minha === vez) recado("Não conseguimos buscar o pedido agora. Confira a internet e tente de novo.", true);
    } finally { if (minha === vez) $("atualizar").disabled = false; }
  }
  $("atualizar").addEventListener("click", buscar);
  window.addEventListener("hashchange", buscar);
  buscar();
})();
