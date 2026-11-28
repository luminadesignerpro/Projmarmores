const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');

const BLACK = rgb(0, 0, 0);
const DARK = rgb(0.1, 0.1, 0.1);
const GRAY = rgb(0.35, 0.35, 0.35);
const WHITE = rgb(1, 1, 1);

const PAGE_W = 595.28; // A4 pt
const PAGE_H = 841.89;
const MARGIN = 28;
const CW = PAGE_W - MARGIN * 2; // 539.28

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

async function gerarPdfOrcamento(dados, fetchLogo) {
  const {
    numero, dataStr, nome, cnpj, tel, bairro, endereco, resp,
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
    validadeDias: empresa.validadeDias || '7'
  };

  const pdfDoc = await PDFDocument.create();
  const fontR = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontB = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  let logoImg = null;
  try {
    const buf = await fetchLogo();
    if (buf) logoImg = await pdfDoc.embedJpg(buf);
  } catch (_) { /* segue sem logo */ }

  const pages = [];
  let page = pdfDoc.addPage([PAGE_W, PAGE_H]);
  pages.push(page);
  let y = PAGE_H - MARGIN;

  function newPage() {
    page = pdfDoc.addPage([PAGE_W, PAGE_H]);
    pages.push(page);
    y = PAGE_H - MARGIN;
  }
  function ensureSpace(h) {
    if (y - h < MARGIN + 24) newPage();
  }

  function drawBox(x, topY, w, h, borderWidth = 0.8) {
    page.drawRectangle({
      x, y: topY - h, width: w, height: h,
      color: WHITE, borderColor: BLACK, borderWidth
    });
  }

  function drawLabeledBox(x, topY, w, h, label, value = '', valueBold = false, valueSize = 8) {
    drawBox(x, topY, w, h, 0.7);
    page.drawText(label, { x: x + 3, y: topY - 7, size: 5.2, font: fontR, color: DARK });
    if (value) {
      const f = valueBold ? fontB : fontR;
      const lines = wrapText(String(value), f, valueSize, w - 6);
      page.drawText(lines[0], { x: x + 3, y: topY - h + 4, size: valueSize, font: f, color: BLACK });
    }
  }

  const hojeStr = dataStr || new Date().toLocaleDateString('pt-BR');

  // ══════════════════════════════════════════════════
  // 1. CABEÇALHO PRINCIPAL (3 colunas com borda preta)
  // ══════════════════════════════════════════════════
  const hdrH = 86;
  const col1W = 92;
  const col3W = 158;
  const col2W = CW - col1W - col3W;

  const col1X = MARGIN;
  const col2X = MARGIN + col1W;
  const col3X = col2X + col2W;

  // Caixa externa e divisórias
  drawBox(col1X, y, col1W, hdrH, 0.9);
  drawBox(col2X, y, col2W, hdrH, 0.9);
  drawBox(col3X, y, col3W, hdrH, 0.9);

  // Logo na Coluna 1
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

  // Dados da Empresa na Coluna 2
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
    page.drawText(`CNPJ: ${emp.cnpj}`, { x: col2X + 6, y: y - 82, size: 6.5, font: fontR, color: DARK });
  }

  // Coluna 3: ORÇAMENTO + Data de Emissão
  const orcSplitY = y - 48;
  page.drawLine({ start: { x: col3X, y: orcSplitY }, end: { x: col3X + col3W, y: orcSplitY }, thickness: 0.8, color: BLACK });
  const orcTxt = 'ORÇAMENTO';
  const orcW = fontB.widthOfTextAtSize(orcTxt, 14);
  page.drawText(orcTxt, { x: col3X + (col3W - orcW) / 2, y: y - 28, size: 14, font: fontB, color: BLACK });

  page.drawText('Data de Emissão', { x: col3X + 4, y: orcSplitY - 8, size: 5.8, font: fontR, color: DARK });
  const dtW = fontB.widthOfTextAtSize(hojeStr, 9);
  page.drawText(hojeStr, { x: col3X + col3W - dtW - 6, y: y - hdrH + 6, size: 9, font: fontB, color: BLACK });

  y -= hdrH;

  // Sub-linha abaixo do cabeçalho (Vendedor / Tel / Data Impressão / Previsão)
  const subH = 20;
  const vW1 = 150;
  const vW2 = 135;
  const vW3 = 120;
  const vW4 = CW - vW1 - vW2 - vW3;
  drawLabeledBox(MARGIN, y, vW1, subH, 'VENDEDOR', resp || emp.nome, false, 7.5);
  drawLabeledBox(MARGIN + vW1, y, vW2, subH, 'TELEFONE', emp.whatsapp, false, 7.5);
  drawLabeledBox(MARGIN + vW1 + vW2, y, vW3, subH, 'DATA IMPRESSÃO', hojeStr, false, 7.5);
  drawLabeledBox(MARGIN + vW1 + vW2 + vW3, y, vW4, subH, 'DATA PREVISÃO INSTALAÇÃO', prazo || '', false, 7.5);
  y -= subH + 8;

  // ══════════════════════════════════════════════════
  // 2. DADOS DO CLIENTE
  // ══════════════════════════════════════════════════
  page.drawText('DADOS DO CLIENTE', { x: MARGIN + 2, y: y + 2, size: 5.8, font: fontB, color: DARK });
  const rH = 21;
  // Linha 1
  const c1 = 310;
  const c2 = 125;
  const c3 = CW - c1 - c2;
  drawLabeledBox(MARGIN, y, c1, rH, 'NOME / RAZÃO SOCIAL', (nome || 'NÃO INFORMADO').toUpperCase(), true, 8.5);
  drawLabeledBox(MARGIN + c1, y, c2, rH, 'CNPJ/CPF', cnpj || '', false, 8);
  drawLabeledBox(MARGIN + c1 + c2, y, c3, rH, 'INSC. ESTADUAL / RG', '', false, 8);
  y -= rH;

  // Linha 2
  const e1 = 290;
  const e2 = 145;
  const e3 = CW - e1 - e2;
  drawLabeledBox(MARGIN, y, e1, rH, 'ENDEREÇO', (endereco || '').toUpperCase(), false, 7.8);
  drawLabeledBox(MARGIN + e1, y, e2, rH, 'BAIRRO/DISTRITO', (bairro || '').toUpperCase(), false, 7.8);
  drawLabeledBox(MARGIN + e1 + e2, y, e3, rH, 'CEP', '', false, 7.8);
  y -= rH;

  // Linha 3
  const m1 = 155;
  const m2 = 40;
  const m3 = 110;
  const m4 = 110;
  const m5 = CW - m1 - m2 - m3 - m4;
  drawLabeledBox(MARGIN, y, m1, rH, 'MUNICÍPIO', (bairro || '').toUpperCase(), false, 7.5);
  drawLabeledBox(MARGIN + m1, y, m2, rH, 'UF', 'CE', false, 7.5);
  drawLabeledBox(MARGIN + m1 + m2, y, m3, rH, 'TELEFONE 1', tel || '', false, 7.5);
  drawLabeledBox(MARGIN + m1 + m2 + m3, y, m4, rH, 'TELEFONE 2', '', false, 7.5);
  drawLabeledBox(MARGIN + m1 + m2 + m3 + m4, y, m5, rH, 'EMAIL', '', false, 7.5);
  y -= rH + 9;

  // ══════════════════════════════════════════════════
  // 3. DADOS DA OBRA
  // ══════════════════════════════════════════════════
  page.drawText('DADOS DA OBRA', { x: MARGIN + 2, y: y + 2, size: 5.8, font: fontB, color: DARK });
  drawLabeledBox(MARGIN, y, e1, rH, 'ENDEREÇO', (endereco || '').toUpperCase(), false, 7.8);
  drawLabeledBox(MARGIN + e1, y, e2, rH, 'BAIRRO/DISTRITO', (bairro || '').toUpperCase(), false, 7.8);
  drawLabeledBox(MARGIN + e1 + e2, y, e3, rH, 'CEP', '', false, 7.8);
  y -= rH;

  const o1 = 155;
  const o2 = 40;
  const o3 = 185;
  const o4 = CW - o1 - o2 - o3;
  drawLabeledBox(MARGIN, y, o1, rH, 'MUNICÍPIO', (bairro || '').toUpperCase(), false, 7.5);
  drawLabeledBox(MARGIN + o1, y, o2, rH, 'UF', 'CE', false, 7.5);
  drawLabeledBox(MARGIN + o1 + o2, y, o3, rH, 'CONTATO', (resp || nome || '').toUpperCase(), false, 7.5);
  drawLabeledBox(MARGIN + o1 + o2 + o3, y, o4, rH, 'TELEFONE 1', tel || '', false, 7.5);
  y -= rH + 14;

  // ══════════════════════════════════════════════════
  // 4. TABELA DE ITENS (Quant | DESCRIÇÃO PRODUTOS/SERVIÇOS | VALORTOTAL)
  // ══════════════════════════════════════════════════
  const qW = 36;
  const vW = 104;
  const dW = CW - qW - vW;

  const thH = 16;
  ensureSpace(thH + 20);
  drawBox(MARGIN, y, qW, thH, 0.9);
  drawBox(MARGIN + qW, y, dW, thH, 0.9);
  drawBox(MARGIN + qW + dW, y, vW, thH, 0.9);

  const qLbl = 'Quant';
  page.drawText(qLbl, { x: MARGIN + (qW - fontB.widthOfTextAtSize(qLbl, 8)) / 2, y: y - 11, size: 8, font: fontB, color: BLACK });
  const dLbl = 'DESCRIÇÃO PRODUTOS/SERVIÇOS';
  page.drawText(dLbl, { x: MARGIN + qW + (dW - fontB.widthOfTextAtSize(dLbl, 8.5)) / 2, y: y - 11, size: 8.5, font: fontB, color: BLACK });
  const vLbl = 'VALORTOTAL';
  page.drawText(vLbl, { x: MARGIN + qW + dW + (vW - fontB.widthOfTextAtSize(vLbl, 8.5)) / 2, y: y - 11, size: 8.5, font: fontB, color: BLACK });
  y -= thH;

  const itensList = Array.isArray(itens) && itens.length ? itens : [];
  let subtotalNum = 0;

  itensList.forEach(it => {
    let descText = (it.desc || '').toUpperCase();
    const extras = [];
    if (it.alt && it.larg) extras.push(`${it.alt}M X ${it.larg}M (${it.m2 || ''})`);
    if (it.cor) extras.push(`COR: ${it.cor.toUpperCase()}`);
    if (it.bizt) extras.push(`LAP.: ${it.bizt.toUpperCase()}`);
    if (extras.length) descText += ` - ${extras.join(' | ')}`;

    const lines = wrapText(descText, fontR, 8, dW - 8);
    const rowH = Math.max(14, lines.length * 10.5 + 4);

    ensureSpace(rowH + 4);
    drawBox(MARGIN, y, qW, rowH, 0.7);
    drawBox(MARGIN + qW, y, dW, rowH, 0.7);
    drawBox(MARGIN + qW + dW, y, vW, rowH, 0.7);

    const qtdStr = String(it.qtd || '1').padStart(2, '0');
    page.drawText(qtdStr, {
      x: MARGIN + (qW - fontR.widthOfTextAtSize(qtdStr, 8)) / 2,
      y: y - rowH / 2 - 3, size: 8, font: fontR, color: BLACK
    });

    let ly = y - 10;
    for (const ln of lines) {
      page.drawText(ln, { x: MARGIN + qW + 4, y: ly, size: 8, font: fontR, color: BLACK });
      ly -= 10.5;
    }

    const totalStr = it.total || 'R$ 0,00';
    page.drawText(totalStr, {
      x: MARGIN + qW + dW + vW - fontR.widthOfTextAtSize(totalStr, 8) - 5,
      y: y - rowH / 2 - 3, size: 8, font: fontR, color: BLACK
    });

    const rawVal = parseFloat(String(totalStr).replace('R$', '').replace(/\./g, '').replace(',', '.').trim()) || 0;
    subtotalNum += rawVal;
    y -= rowH;
  });

  if (!itensList.length) {
    const rowH = 16;
    drawBox(MARGIN, y, qW, rowH, 0.7);
    drawBox(MARGIN + qW, y, dW, rowH, 0.7);
    drawBox(MARGIN + qW + dW, y, vW, rowH, 0.7);
    page.drawText('(NENHUM ITEM ESPECIFICADO)', { x: MARGIN + qW + 4, y: y - 11, size: 8, font: fontR, color: GRAY });
    y -= rowH;
  }

  // Linha em branco de respiro antes do subtotal (igual à imagem 1)
  const emptyH = 14;
  drawBox(MARGIN, y, qW, emptyH, 0.7);
  drawBox(MARGIN + qW, y, dW, emptyH, 0.7);
  drawBox(MARGIN + qW + dW, y, vW, emptyH, 0.7);
  y -= emptyH;

  // Linha SUBTOTAL
  const subRowH = 26;
  ensureSpace(subRowH + 10);
  drawBox(MARGIN, y, qW + dW, subRowH, 0.8);
  drawBox(MARGIN + qW + dW, y, vW, subRowH, 0.8);

  const subLbl = 'SUBTOTAL';
  page.drawText(subLbl, {
    x: MARGIN + qW + dW - fontB.widthOfTextAtSize(subLbl, 6.5) - 6,
    y: y - 10, size: 6.5, font: fontB, color: DARK
  });
  const totalDocStr = total || `R$ ${subtotalNum.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  page.drawText(totalDocStr, {
    x: MARGIN + qW + dW + vW - fontB.widthOfTextAtSize(totalDocStr, 9.5) - 6,
    y: y - 12, size: 9.5, font: fontB, color: BLACK
  });

  // Se houver material/observação curta destacada
  const coresResumo = [...new Set(itensList.map(i => i.cor).filter(Boolean))].join(', ');
  if (coresResumo) {
    page.drawText(`MATERIAL ${coresResumo.toUpperCase()}`, {
      x: MARGIN + 4, y: y - 20, size: 8.5, font: fontB, color: BLACK
    });
  }

  y -= subRowH + 12;

  // ══════════════════════════════════════════════════
  // 5. TOTAL DOCUMENTO
  // ══════════════════════════════════════════════════
  ensureSpace(34);
  page.drawText('TOTAL DOCUMENTO', { x: MARGIN + 2, y: y + 2, size: 5.5, font: fontB, color: DARK });
  const totCols = [
    ['VALOR TOTAL PRODUTOS', totalDocStr, false],
    ['TOTAL SERVIÇOS', '0,0', false],
    ['VALOR FRETE', '0,0', false],
    ['DESCONTO', '0,0', false],
    ['OUTRAS DESPESAS', '0,0', false],
    ['VALOR TOTAL DOCUMENTO', totalDocStr, true]
  ];
  const tColW = CW / totCols.length;
  const totH = 22;
  totCols.forEach(([lbl, val, isBold], idx) => {
    const tx = MARGIN + idx * tColW;
    drawBox(tx, y, tColW, totH, 0.7);
    page.drawText(lbl, { x: tx + 3, y: y - 7, size: 4.8, font: fontR, color: DARK });
    const f = isBold ? fontB : fontR;
    const sz = isBold ? 8.5 : 7.5;
    page.drawText(val, {
      x: tx + tColW - f.widthOfTextAtSize(val, sz) - 4,
      y: y - totH + 5, size: sz, font: f, color: BLACK
    });
  });
  y -= totH + 8;

  // ══════════════════════════════════════════════════
  // 6. VALORES E CONDIÇÕES
  // ══════════════════════════════════════════════════
  const condLines = [
    `FORMA DE PAGAMENTO: ${(forma || 'À VISTA').toUpperCase()}`
  ];
  if (prazo) condLines.push(`PRAZO DE ENTREGA: ${prazo.toUpperCase()}`);
  if (garantia) condLines.push(`GARANTIA: ${garantia.toUpperCase()}`);
  if (obs) condLines.push(`OBSERVAÇÕES: ${obs.toUpperCase()}`);
  condLines.push(`CHAVE PIX PARA PAGAMENTO: ${emp.pix}`);

  const wrappedCond = [];
  for (const cl of condLines) {
    wrappedCond.push(...wrapText(cl, fontR, 8, CW - 14));
  }
  const condBoxH = 22 + wrappedCond.length * 11 + 8;
  ensureSpace(condBoxH + 10);

  drawBox(MARGIN, y, CW, condBoxH, 0.7);
  page.drawText('VALORES E CONDIÇÕES', { x: MARGIN + 6, y: y - 12, size: 8.5, font: fontR, color: DARK });
  let cy = y - 28;
  for (const ln of wrappedCond) {
    page.drawText(ln, { x: MARGIN + 6, y: cy, size: 8, font: fontR, color: BLACK });
    cy -= 11;
  }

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
      if (!raw) return res.status(400).json({ error: 'Dados do orçamento não informados.' });
      const b64 = raw.replace(/-/g, '+').replace(/_/g, '/');
      const jsonStr = Buffer.from(b64, 'base64').toString('utf8');
      dados = JSON.parse(jsonStr);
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

    const pdfBytes = await gerarPdfOrcamento(dados, fetchLogo);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="orcamento-${(dados.numero || '0001').replace('#', '')}.pdf"`);
    res.status(200).send(Buffer.from(pdfBytes));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message || 'Erro ao gerar PDF do orçamento.' });
  }
};
