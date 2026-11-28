const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');

const BLACK = rgb(0, 0, 0);
const DARK = rgb(0.18, 0.18, 0.18);
const WHITE = rgb(1, 1, 1);

const PAGE_W = 595.28; // A4
const PAGE_H = 841.89;
const MARGIN = 24;
const CW = PAGE_W - MARGIN * 2;

function wrapText(text, font, size, maxWidth) {
  const words = String(text == null ? '' : text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (font.widthOfTextAtSize(test, size) > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

async function gerarPdfContrato(dados, fetchLogo) {
  const {
    numero, dataStr, nome, cnpj, tel, endereco, resp,
    itens, total, forma, obs, prazo, garantia, empresa = {}
  } = dados;

  const emp = {
    nome: (empresa.nome || 'PROJMARMORES').toUpperCase(),
    subtitulo: (empresa.subtitulo || 'MÁRMORES E GRANITOS E IMPORTADOS').toUpperCase(),
    endereco: empresa.endereco || 'José Rebouças Lins, Nro. 1895',
    cidade: empresa.cidade || 'Itaitinga / CE',
    whatsapp: empresa.whatsapp || '(85) 99451-4804',
    instagram: empresa.instagram || '@projmarmores',
    pix: empresa.pix || '05714829379',
    cnpj: empresa.cnpj || '',
    contratoVendedor: empresa.contratoVendedor || '',
    contratoIntro: empresa.contratoIntro || 'As partes acima identificadas têm, entre si, justo e acertado o presente contrato de prestação de serviço, pelas condições de preço, forma e termo de pagamento descrito no presente.',
    contratoPrazo: empresa.contratoPrazo || '20 dias úteis após conferir as medidas no local.',
    contratoClausulas: empresa.contratoClausulas || ''
  };

  const pdfDoc = await PDFDocument.create();
  const fontR = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontB = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  let logoImg = null;
  try {
    const buf = await fetchLogo();
    if (buf) logoImg = await pdfDoc.embedJpg(buf);
  } catch (_) { /* segue sem logo */ }

  let page = pdfDoc.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - MARGIN;

  function ensureSpace(h) {
    if (y - h < MARGIN + 24) {
      page = pdfDoc.addPage([PAGE_W, PAGE_H]);
      y = PAGE_H - MARGIN;
    }
  }

  function drawBox(x, topY, w, h, lineW = 0.7) {
    page.drawRectangle({
      x, y: topY - h, width: w, height: h,
      borderColor: BLACK, borderWidth: lineW, color: WHITE
    });
  }

  function drawLabeledBox(x, topY, w, h, label, value, boldVal = false, valueSize = 8) {
    drawBox(x, topY, w, h, 0.7);
    if (label) {
      page.drawText(label, { x: x + 3, y: topY - 7.5, size: 5.8, font: fontR, color: DARK });
    }
    if (value) {
      const f = boldVal ? fontB : fontR;
      const lines = wrapText(String(value), f, valueSize, w - 6);
      page.drawText(lines[0], { x: x + 3, y: topY - h + 4, size: valueSize, font: f, color: BLACK });
    }
  }

  const hojeStr = dataStr || new Date().toLocaleDateString('pt-BR');

  // ══════════════════════════════════════════════════
  // 1. CABEÇALHO PRINCIPAL (3 colunas igual modelo)
  // ══════════════════════════════════════════════════
  const hdrH = 86;
  const col1W = 92;
  const col3W = 165;
  const col2W = CW - col1W - col3W;
  const col1X = MARGIN;
  const col2X = MARGIN + col1W;
  const col3X = col2X + col2W;

  drawBox(col1X, y, col1W, hdrH, 0.9);
  drawBox(col2X, y, col2W, hdrH, 0.9);
  drawBox(col3X, y, col3W, hdrH, 0.9);

  if (logoImg) {
    const pad = 6;
    const maxW = col1W - pad * 2;
    const maxH = hdrH - pad * 2;
    const dims = logoImg.scale(1);
    const ratio = dims.width / dims.height;
    let lw = maxW;
    let lh = lw / ratio;
    if (lh > maxH) {
      lh = maxH;
      lw = lh * ratio;
    }
    page.drawImage(logoImg, {
      x: col1X + (col1W - lw) / 2,
      y: y - hdrH + (hdrH - lh) / 2,
      width: lw,
      height: lh
    });
  }

  const empTitleW = fontB.widthOfTextAtSize(emp.nome, 10.5);
  page.drawText(emp.nome, {
    x: col2X + Math.max(4, (col2W - empTitleW) / 2),
    y: y - 13, size: 10.5, font: fontB, color: BLACK
  });
  const subLines = wrapText(emp.subtitulo, fontB, 8, col2W - 10);
  let sy = y - 24;
  for (const sl of subLines.slice(0, 2)) {
    const sw = fontB.widthOfTextAtSize(sl, 8);
    page.drawText(sl, {
      x: col2X + Math.max(4, (col2W - sw) / 2),
      y: sy, size: 8, font: fontB, color: BLACK
    });
    sy -= 10;
  }
  page.drawText(`RUA: ${emp.endereco}`, { x: col2X + 6, y: y - 47, size: 6.8, font: fontR, color: DARK });
  page.drawText(emp.cidade, { x: col2X + 6, y: y - 56, size: 6.8, font: fontR, color: DARK });
  page.drawText(`Telefone(s): ${emp.whatsapp}`, { x: col2X + 6, y: y - 65, size: 6.8, font: fontR, color: DARK });
  page.drawText(`Instagram: ${emp.instagram}   |   Nº ${numero || '#0001'}`, { x: col2X + 6, y: y - 74, size: 6.5, font: fontR, color: DARK });
  if (emp.cnpj) {
    page.drawText(`Insc. Est. / Cnpj: ${emp.cnpj}`, { x: col2X + 6, y: y - 82, size: 6.5, font: fontR, color: DARK });
  }

  // Coluna 3: CONTRATO DE SERVIÇO + Data
  const split1Y = y - 38;
  const split2Y = y - 62;
  page.drawLine({ start: { x: col3X, y: split1Y }, end: { x: col3X + col3W, y: split1Y }, thickness: 0.8, color: BLACK });
  page.drawLine({ start: { x: col3X, y: split2Y }, end: { x: col3X + col3W, y: split2Y }, thickness: 0.8, color: BLACK });

  const titTxt = 'CONTRATO DE SERVIÇO';
  const titW = fontB.widthOfTextAtSize(titTxt, 11.5);
  page.drawText(titTxt, { x: col3X + (col3W - titW) / 2, y: y - 24, size: 11.5, font: fontB, color: BLACK });

  const dtW = fontB.widthOfTextAtSize(hojeStr, 10);
  page.drawText(hojeStr, { x: col3X + (col3W - dtW) / 2, y: split1Y - 16, size: 10, font: fontB, color: BLACK });

  if (numero) {
    const numTxt = `Nº ${numero}`;
    const numW = fontB.widthOfTextAtSize(numTxt, 9);
    page.drawText(numTxt, { x: col3X + (col3W - numW) / 2, y: split2Y - 15, size: 9, font: fontB, color: BLACK });
  }

  y -= hdrH;

  // ══════════════════════════════════════════════════
  // 2. SUB-LINHA VENDEDOR / TELEFONE
  // ══════════════════════════════════════════════════
  const subH = 20;
  const vW1 = 155;
  const vW2 = 150;
  const vW3 = CW - vW1 - vW2;
  const vendedorNome = emp.contratoVendedor || resp || emp.nome;
  drawLabeledBox(MARGIN, y, vW1, subH, 'VENDEDOR', vendedorNome, false, 7.5);
  drawLabeledBox(MARGIN + vW1, y, vW2, subH, 'TELEFONE', emp.whatsapp, false, 7.5);
  drawLabeledBox(MARGIN + vW1 + vW2, y, vW3, subH, '', '', false, 7.5);
  y -= subH;

  // ══════════════════════════════════════════════════
  // 3. CAIXA DADOS DO CLIENTE
  // ══════════════════════════════════════════════════
  const cliLines = [];
  const linha1 = `DADOS DO CLIENTE: ${(nome || 'Não informado')}${cnpj ? ', CPF/CNPJ: ' + cnpj : ''}${tel ? ', Tel: ' + tel : ''}.`;
  cliLines.push(...wrapText(linha1, fontR, 8.5, CW - 12));
  if (endereco) {
    cliLines.push(...wrapText(`Endereço: ${endereco}`, fontR, 8.5, CW - 12));
  }
  const cliH = Math.max(28, 10 + cliLines.length * 12);
  drawBox(MARGIN, y, CW, cliH, 0.8);
  let cy = y - 12;
  for (const cl of cliLines) {
    page.drawText(cl, { x: MARGIN + 6, y: cy, size: 8.5, font: fontR, color: BLACK });
    cy -= 12;
  }
  y -= (cliH + 14);

  // ══════════════════════════════════════════════════
  // 4. TEXTO INTRODUTÓRIO
  // ══════════════════════════════════════════════════
  const introLines = wrapText(emp.contratoIntro, fontR, 8.5, CW);
  for (const il of introLines) {
    ensureSpace(12);
    page.drawText(il, { x: MARGIN, y, size: 8.5, font: fontR, color: BLACK });
    y -= 12;
  }
  y -= 10;

  // ══════════════════════════════════════════════════
  // 5. DO OBJETO CONTRATO (caixa com borda preta)
  // ══════════════════════════════════════════════════
  ensureSpace(40);
  page.drawText('DO OBJETO CONTRATO', { x: MARGIN + 8, y, size: 8.5, font: fontB, color: BLACK });
  y -= 5;

  const objLinhas = [];
  (itens || []).forEach(it => {
    const descUp = String(it.desc || '').toUpperCase();
    let det = '';
    if (it.alt && it.larg) det += ` (${it.alt}M X ${it.larg}M)`;
    if (it.cor) det += ` - ${String(it.cor).toUpperCase()}`;
    if (it.qtd && String(it.qtd) !== '1') det += ` [QTD: ${it.qtd}]`;
    objLinhas.push(...wrapText(`${descUp}${det}`, fontR, 8.5, CW - 14));
  });
  if (!objLinhas.length) objLinhas.push('(ITENS NÃO ESPECIFICADOS)');

  const objBoxH = Math.max(36, 12 + objLinhas.length * 13);
  ensureSpace(objBoxH + 10);
  drawBox(MARGIN, y, CW, objBoxH, 0.7);
  let oy = y - 14;
  for (const ol of objLinhas) {
    page.drawText(ol, { x: MARGIN + 6, y: oy, size: 8.5, font: fontR, color: BLACK });
    oy -= 13;
  }
  y -= (objBoxH + 16);

  // ══════════════════════════════════════════════════
  // 6. PRAZO DE ENTREGA & FORMA DE PAGAMENTO
  // ══════════════════════════════════════════════════
  const prazoTxt = prazo || emp.contratoPrazo || 'A combinar.';
  const prazoLines = wrapText(`PRAZO DE ENTREGA: ${prazoTxt}`, fontR, 8.5, CW);
  for (let i = 0; i < prazoLines.length; i++) {
    ensureSpace(12);
    page.drawText(prazoLines[i], { x: MARGIN, y, size: 8.5, font: i === 0 ? fontB : fontR, color: BLACK });
    y -= 12;
  }
  y -= 10;

  ensureSpace(28);
  page.drawText('FORMA DE PAGAMENTO:', { x: MARGIN, y, size: 8.5, font: fontB, color: BLACK });
  y -= 13;
  const pagTxt = `Valor do serviço total ${total || 'R$ 0,00'}${forma ? ' (' + forma + ')' : ''}.${obs ? ' ' + obs + '.' : ''}${garantia ? ' Garantia: ' + garantia + '.' : ''} Chave Pix: ${emp.pix}.`;
  for (const pl of wrapText(pagTxt, fontR, 8.5, CW)) {
    ensureSpace(12);
    page.drawText(pl, { x: MARGIN, y, size: 8.5, font: fontR, color: BLACK });
    y -= 12;
  }

  if (emp.contratoClausulas) {
    y -= 8;
    for (const cl of wrapText(emp.contratoClausulas, fontR, 8, CW)) {
      ensureSpace(12);
      page.drawText(cl, { x: MARGIN, y, size: 8, font: fontR, color: DARK });
      y -= 11;
    }
  }

  y -= 36;

  // ══════════════════════════════════════════════════
  // 7. ASSINATURAS (VENDEDOR e CLIENTE)
  // ══════════════════════════════════════════════════
  ensureSpace(90);
  const sigW = 210;
  page.drawText(vendedorNome, { x: MARGIN + 26, y: y + 4, size: 9, font: fontB, color: BLACK });
  page.drawLine({ start: { x: MARGIN, y }, end: { x: MARGIN + sigW, y }, thickness: 0.8, color: BLACK });
  page.drawText('VENDEDOR:', { x: MARGIN + 42, y: y - 12, size: 8.5, font: fontR, color: BLACK });

  y -= 44;
  page.drawLine({ start: { x: MARGIN, y }, end: { x: MARGIN + sigW, y }, thickness: 0.8, color: BLACK });
  page.drawText(`CLIENTE: ${nome || ''}`, { x: MARGIN + 42, y: y - 12, size: 8.5, font: fontR, color: BLACK });

  return pdfDoc.save();
}

module.exports = async (req, res) => {
  if (req.method !== 'POST' && req.method !== 'GET') {
    return res.status(405).json({ error: 'Método não permitido' });
  }
  try {
    let dados = {};
    if (req.method === 'GET') {
      const raw = req.query && req.query.d ? String(req.query.d) : '';
      if (!raw) return res.status(400).json({ error: 'Dados do contrato não informados.' });
      let b64 = raw.replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      dados = JSON.parse(Buffer.from(b64, 'base64').toString('utf8'));
    } else {
      dados = req.body || {};
    }

    const fetchLogo = async () => {
      const host = req.headers.host;
      const proto = host && host.includes('localhost') ? 'http' : 'https';
      const resp = await fetch(`${proto}://${host}/logo.jpg`);
      if (!resp.ok) return null;
      return Buffer.from(await resp.arrayBuffer());
    };

    const pdfBytes = await gerarPdfContrato(dados, fetchLogo);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="contrato-${(dados.numero || '0001').replace('#', '')}.pdf"`);
    res.status(200).send(Buffer.from(pdfBytes));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message || 'Erro ao gerar PDF.' });
  }
};
