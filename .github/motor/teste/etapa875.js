// 8.75: a data da ciência tácita / envio / publicação do aviso não é data de audiência; domingo não tem ato. Dados INVENTADOS.
const T = require('./teste.js'); const { C, assert } = T;
const fut = d => { const x = new Date(Date.now() + d * 86400000); return x; };
const br = x => ('0' + x.getDate()).slice(-2) + '/' + ('0' + (x.getMonth() + 1)).slice(-2) + '/' + x.getFullYear();
let d1 = fut(10); while (d1.getDay() === 0 || d1.getDay() === 6) d1 = new Date(d1.getTime() + 86400000);
let a = C.acharAto_('Intimação eletrônica do eproc TJSC. Ato: intimação eletrônica - Audiência. Prazo: 5 dias úteis — aguardando abertura; se ninguém abrir, a ciência é tácita em ' + br(d1) + '. Enviada pelo eproc em ' + br(fut(1)) + '.');
assert(!a || !a.data, 'eproc "intimação eletrônica - Audiência" com a data da ciência tácita: não vira audiência nessa data');
a = C.acharAto_('Fica designada audiência de conciliação para o dia ' + br(d1) + ' às 14h30.');
assert(a && a.data && a.hora === '14:30', 'audiência designada com data e hora continua sendo lida');
let dom = fut(8); while (dom.getDay() !== 0) dom = new Date(dom.getTime() + 86400000);
a = C.acharAto_('Fica designada audiência de conciliação para o dia ' + br(dom) + '.');
assert(!a || !a.data, 'domingo não é data de audiência');
a = C.acharAto_('Expedida/certificada a intimação eletrônica - Audiência designada. A ciência é tácita em ' + br(d1) + '.');
assert(a && a.semData && !a.data, 'audiência designada sem data no aviso: vira "abrir o processo e lançar na agenda", não a data da ciência');
T.fim && T.fim();
