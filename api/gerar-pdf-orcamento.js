const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');

// ── Cores ──
const GOLD      = rgb(201/255, 168/255, 76/255);
const DARK      = rgb(0.08, 0.08, 0.08);
const GRAY      = rgb(0.45, 0.45, 0.45);
const LIGHT_GRAY= rgb(0.90, 0.90, 0.90);
const WHITE     = rgb(1, 1, 1);
const HEADER_BG = rgb(0.08, 0.08, 0.08);  // cabeçalho tabela escuro
const ROW_ALT   = rgb(0.97, 0.97, 0.97);  // linha alternada
const BLACK     = rgb(0, 0, 0);

// ── Página A4 ──
const PAGE_W = 595.28;
const PAGE_H  = 841.89;
const MARGIN  = 36;
const CW      = PAGE_W - MARGIN * 2;    // 523.28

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

  // Dados da empresa (vindos do frontend ou padrão)
  const emp = {
    nome:        empresa.nome       || 'PROJMARMORES',
    subtitulo:   empresa.subtitulo  || 'Mármores, Granitos e Importados',
    endereco:    empresa.endereco   || 'José Rebouças Lins 1895, Jabuti',
    cidade:      empresa.cidade     || 'Itaitinga - CE',
    whatsapp:    empresa.whatsapp   || '(85) 99451-4804',
    instagram:   empresa.instagram  || '@projmarmores',
    pix:         empresa.pix        || '05714829379',
    validadeDias:empresa.validadeDias || '7'
  };

  const pdfDoc     = await PDFDocument.create();
  const fontR      = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontB      = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  let logoImg = null;
  try {
    const buf = await fetchLogo();
    if (buf) logoImg = await pdfDoc.embedJpg(buf);
  } catch (_) { /* sem logo */ }

  const pages = [];
  let page = pdfDoc.addPage([PAGE_W, PAGE_H]);
  pages.push(page);
  let y = PAGE_H - MARGIN;

  function newPage() {
    page = pdfDoc.addPage([PAGE_W, PAGE_H]);
    pages.push(page);
    y = PAGE_H - MARGIN;
  }
  function space(h) { if (y - h < MARGIN + 20) newPage(); }

  // ── Utilitário: celula de texto com quebra ──
  function cellText(text, x, cellY, w, size, font, color = DARK, align = 'left') {
    const lines = wrapText(String(text || ''), font, size, w - 4);
    let ly = cellY;
    for (const ln of lines) {
      let tx = x + 2;
      if (align === 'center') {
        const tw = font.widthOfTextAtSize(ln, size);
        tx = x + (w - tw) / 2;
      } else if (align === 'right') {
        const tw = font.widthOfTextAtSize(ln, size);
        tx = x + w - tw - 2;
      }
      page.drawText(ln, { x: tx, y: ly - size, size, font, color });
      ly -= size + 2;
    }
    return lines.length;
  }

  // ══════════════════════════════════════
  // CABEÇALHO (Header com logo + título "ORÇAMENTO" + data)
  // ══════════════════════════════════════
  const headerH = 72;
  page.drawRectangle({ x: MARGIN, y: y - headerH, width: CW, height: headerH, color: WHITE, borderColor: LIGHT_GRAY, borderWidth: 0.5 });

  // Logo
  const LOGO_SZ = 56;
  if (logoImg) {
    const dims = logoImg.scale(1);
    const ratio = dims.width / dims.height;
    const lw = LOGO_SZ * Math.min(ratio, 1);
    const lh = LOGO_SZ / Math.max(ratio, 1);
    page.drawImage(logoImg, { x: MARGIN + 6, y: y - headerH + (headerH - lh) / 2, width: lw, height: lh });
  }

  // Bloco empresa (centro-esquerda)
  const empX = logoImg ? MARGIN + LOGO_SZ + 14 : MARGIN + 8;
  const empMaxW = CW * 0.52;
  page.drawText(emp.nome, { x: empX, y: y - 16, size: 13, font: fontB, color: DARK });
  page.drawText(emp.subtitulo, { x: empX, y: y - 29, size: 8, font: fontR, color: GRAY });
  page.drawText(`RUA: ${emp.endereco}`, { x: empX, y: y - 40, size: 7.5, font: fontR, color: GRAY });
  page.drawText(`${emp.cidade}`, { x: empX, y: y - 50, size: 7.5, font: fontR, color: GRAY });
  page.drawText(`Fone: ${emp.whatsapp}  |  Insta: ${emp.instagram}`, { x: empX, y: y - 60, size: 7.5, font: fontR, color: GRAY });

  // Bloco "ORÇAMENTO" (direita)
  const orcBlock = MARGIN + CW * 0.72;
  const orcW     = CW * 0.28;
  page.drawRectangle({ x: orcBlock, y: y - headerH + 1, width: orcW - 1, height: headerH - 2, color: HEADER_BG });
  page.drawText('ORÇAMENTO', { x: orcBlock + 10, y: y - 20, size: 14, font: fontB, color: GOLD });
  const dataLabel = `Data de Emissão:`;
  const dataVal   = dataStr || new Date().toLocaleDateString('pt-BR');
  page.drawText(dataLabel,  { x: orcBlock + 6, y: y - 36, size: 7.5, font: fontR, color: LIGHT_GRAY });
  page.drawText(dataVal,    { x: orcBlock + 6, y: y - 47, size: 8,   font: fontB, color: WHITE });
  const validLabel = `Data Prev. Validade:`;
  page.drawText(validLabel, { x: orcBlock + 6, y: y - 60, size: 7.5, font: fontR, color: LIGHT_GRAY });
  page.drawText(dataVal,    { x: orcBlock + 6, y: y - 71, size: 8,   font: fontB, color: WHITE });

  y -= headerH + 6;

  // ══════════════════════════════════════
  // BLOCO CEDENTE / CLIENTE
  // ══════════════════════════════════════
  function drawInfoBlock(label, leftRows, rightRows) {
    const BH = 14;
    const rows = Math.max(leftRows.length, rightRows.length);
    const bh = rows * BH + 20;
    space(bh + 10);

    // Título do bloco (faixa dourada)
    page.drawRectangle({ x: MARGIN, y: y - 14, width: CW, height: 14, color: GOLD });
    page.drawText(label, { x: MARGIN + 5, y: y - 11, size: 8, font: fontB, color: WHITE });
    y -= 14;

    // Fundo branco
    page.drawRectangle({ x: MARGIN, y: y - bh, width: CW, height: bh, color: WHITE, borderColor: LIGHT_GRAY, borderWidth: 0.5 });

    const colW = CW / 2;
    let ry = y - 12;
    const maxR = Math.max(leftRows.length, rightRows.length);
    for (let i = 0; i < maxR; i++) {
      // coluna esquerda
      if (leftRows[i]) {
        const [lbl, val] = leftRows[i];
        page.drawText(lbl, { x: MARGIN + 4, y: ry, size: 7, font: fontB, color: GRAY });
        page.drawText(val || '', { x: MARGIN + 4 + fontB.widthOfTextAtSize(lbl, 7) + 3, y: ry, size: 7.5, font: fontR, color: DARK });
      }
      // coluna direita
      if (rightRows[i]) {
        const [lbl, val] = rightRows[i];
        page.drawText(lbl, { x: MARGIN + colW + 4, y: ry, size: 7, font: fontB, color: GRAY });
        page.drawText(val || '', { x: MARGIN + colW + 4 + fontB.widthOfTextAtSize(lbl, 7) + 3, y: ry, size: 7.5, font: fontR, color: DARK });
      }
      ry -= BH;
    }
    y -= bh + 4;
  }

  // Cedente (empresa)
  drawInfoBlock('CEDENTE', [
    ['RAZÃO SOCIAL:', emp.nome],
    ['ENDEREÇO:', emp.endereco],
    ['MUNICÍPIO:', emp.cidade],
  ], [
    ['TELEFONE 1:', emp.whatsapp],
    ['BAIRRO/DISTRITO:', 'Jabuti'],
    ['EMAIL:', `Insta: ${emp.instagram}`],
  ]);

  // Sacado (cliente)
  const endStr = endereco || (bairro ? bairro : '');
  drawInfoBlock('SACADO (CLIENTE)', [
    ['NOME:', nome || 'Não informado'],
    ['ENDEREÇO:', endStr || 'Não informado'],
    ['MUNICÍPIO:', bairro || ''],
  ], [
    ['CPF/CNPJ:', cnpj || ''],
    ['TELEFONE 1:', tel || ''],
    ['RESPONSÁVEL:', resp || ''],
  ]);

  y -= 4;

  // ══════════════════════════════════════
  // TABELA DE ITENS
  // ══════════════════════════════════════
  const COL = {
    qtd:   { x: MARGIN,       w: 30,  align: 'center' },
    desc:  { x: MARGIN + 30,  w: 270, align: 'left'   },
    total: { x: MARGIN + 300, w: CW - 300, align: 'right' }
  };

  // Cabeçalho da tabela
  const TH = 16;
  space(TH + 4);
  page.drawRectangle({ x: MARGIN, y: y - TH, width: CW, height: TH, color: HEADER_BG });
  page.drawText('QUAL', { x: COL.qtd.x + 4,  y: y - TH + 4, size: 7.5, font: fontB, color: WHITE });
  page.drawText('DESCRIÇÃO  PRODUTOS/SERVIÇOS', { x: COL.desc.x + 4, y: y - TH + 4, size: 7.5, font: fontB, color: WHITE });
  page.drawText('VALOR TOTAL', { x: COL.total.x + COL.total.w - fontB.widthOfTextAtSize('VALOR TOTAL', 7.5) - 4, y: y - TH + 4, size: 7.5, font: fontB, color: WHITE });
  y -= TH;

  // Separador vertical entre colunas no cabeçalho (decorativo)
  const itensList = Array.isArray(itens) && itens.length ? itens : [];
  let subtotal = 0;

  itensList.forEach((it, idx) => {
    // Texto da descrição (com dimensões e detalhes)
    let descText = it.desc || '';
    const details = [];
    if (it.alt && it.larg) details.push(`${it.alt}m × ${it.larg}m = ${it.m2}`);
    if (it.cor)  details.push(`Cor: ${it.cor}`);
    if (it.bizt) details.push(`Lapidação: ${it.bizt}`);
    if (details.length) descText += `  [${details.join(' | ')}]`;

    const descLines = wrapText(descText, fontR, 8, COL.desc.w - 6);
    const rowH = Math.max(14, descLines.length * 11 + 4);

    space(rowH + 2);
    const rowBg = idx % 2 === 0 ? WHITE : ROW_ALT;
    page.drawRectangle({ x: MARGIN, y: y - rowH, width: CW, height: rowH, color: rowBg, borderColor: LIGHT_GRAY, borderWidth: 0.3 });

    // QTD
    const qtdStr = String(it.qtd || '01').padStart(2, '0');
    const qtdW = fontB.widthOfTextAtSize(qtdStr, 8.5);
    page.drawText(qtdStr, { x: COL.qtd.x + (COL.qtd.w - qtdW) / 2, y: y - rowH / 2 - 3, size: 8.5, font: fontB, color: DARK });

    // DESCRIÇÃO (multi-linha)
    let ly = y - 8;
    for (const ln of descLines) {
      page.drawText(ln, { x: COL.desc.x + 4, y: ly, size: 8, font: fontR, color: DARK });
      ly -= 11;
    }

    // VALOR TOTAL (alinhado à direita)
    const totalStr = it.total || 'R$ 0,00';
    const tW = fontB.widthOfTextAtSize(totalStr, 8.5);
    page.drawText(totalStr, { x: COL.total.x + COL.total.w - tW - 4, y: y - rowH / 2 - 3, size: 8.5, font: fontB, color: DARK });

    // Separador vertical
    page.drawLine({ start: { x: COL.desc.x, y: y }, end: { x: COL.desc.x, y: y - rowH }, thickness: 0.4, color: LIGHT_GRAY });
    page.drawLine({ start: { x: COL.total.x, y: y }, end: { x: COL.total.x, y: y - rowH }, thickness: 0.4, color: LIGHT_GRAY });

    // Acumula subtotal
    const rawTotal = parseFloat((it.total || '0').replace('R$','').replace(/\./g,'').replace(',','.').trim()) || 0;
    subtotal += rawTotal;

    y -= rowH;
  });

  if (!itensList.length) {
    space(14);
    page.drawRectangle({ x: MARGIN, y: y - 14, width: CW, height: 14, color: ROW_ALT, borderColor: LIGHT_GRAY, borderWidth: 0.3 });
    page.drawText('(Nenhum item especificado)', { x: MARGIN + 4, y: y - 10, size: 8, font: fontR, color: GRAY });
    y -= 14;
  }

  // Linha de MATERIAL / agrupador (opcional, apenas se obs existir)
  if (obs) {
    space(14);
    page.drawRectangle({ x: MARGIN, y: y - 14, width: CW, height: 14, color: rgb(0.95,0.95,0.95), borderColor: LIGHT_GRAY, borderWidth: 0.3 });
    page.drawText(obs, { x: MARGIN + 4, y: y - 10, size: 7.5, font: fontB, color: DARK });
    y -= 14;
  }

  y -= 4;

  // ── Faixa de subtotal / totais ──
  const totais = [
    ['TOTAL TOTAL PRODUTOS', ''],
    ['TOTAL SERVIÇOS', ''],
    ['VALOR FRETE', '0,0'],
    ['DESCONTO', '0,0'],
    ['OUTRAS DESPESAS', '0,0'],
    ['VALOR TOTAL DO DOCUMENTO', total || `R$ ${subtotal.toLocaleString('pt-BR',{minimumFractionDigits:2})}`],
  ];
  const TFH = 11;
  const totW = CW / totais.length;
  space(TFH + 4);
  page.drawRectangle({ x: MARGIN, y: y - TFH, width: CW, height: TFH, color: LIGHT_GRAY, borderColor: LIGHT_GRAY, borderWidth: 0.3 });
  totais.forEach((t, i) => {
    const tx = MARGIN + i * totW;
    page.drawText(t[0], { x: tx + 2, y: y - 7, size: 5.5, font: fontB, color: GRAY });
    if (i > 0) page.drawLine({ start: { x: tx, y }, end: { x: tx, y: y - TFH }, thickness: 0.3, color: LIGHT_GRAY });
  });
  y -= TFH;

  page.drawRectangle({ x: MARGIN, y: y - TFH - 2, width: CW, height: TFH + 2, color: WHITE, borderColor: LIGHT_GRAY, borderWidth: 0.3 });
  totais.forEach((t, i) => {
    const tx = MARGIN + i * totW;
    const isLast = i === totais.length - 1;
    page.drawText(t[1], { x: tx + 2, y: y - 9, size: isLast ? 7.5 : 7, font: isLast ? fontB : fontR, color: isLast ? DARK : GRAY });
  });
  y -= TFH + 2 + 8;

  // ══════════════════════════════════════
  // VALORES E CONDIÇÕES
  // ══════════════════════════════════════
  space(70);
  const condH = 14;
  page.drawRectangle({ x: MARGIN, y: y - condH, width: CW, height: condH, color: GOLD });
  page.drawText('VALORES E CONDIÇÕES', { x: MARGIN + 5, y: y - 10, size: 8, font: fontB, color: WHITE });
  y -= condH;

  const condLines = [
    `FORMA DE PAGAMENTO: ${forma || 'À vista'}`,
  ];
  if (prazo)    condLines.push(`PRAZO DE ENTREGA: ${prazo}`);
  if (garantia) condLines.push(`GARANTIA: ${garantia}`);
  condLines.push(`CHAVE PIX PARA PAGAMENTO: ${emp.pix}`);

  const condBlockH = condLines.length * 13 + 10;
  page.drawRectangle({ x: MARGIN, y: y - condBlockH, width: CW, height: condBlockH, color: WHITE, borderColor: LIGHT_GRAY, borderWidth: 0.5 });
  let cy = y - 11;
  for (const ln of condLines) {
    page.drawText(ln, { x: MARGIN + 6, y: cy, size: 8, font: fontR, color: DARK });
    cy -= 13;
  }
  y -= condBlockH + 8;

  // ══════════════════════════════════════
  // ASSINATURA
  // ══════════════════════════════════════
  space(60);
  y -= 30;
  const sigCW = 200;
  const sigX  = (PAGE_W - sigCW) / 2;
  page.drawLine({ start: { x: sigX, y }, end: { x: sigX + sigCW, y }, thickness: 0.8, color: DARK });
  y -= 14;
  const nameStr = (nome || 'CLIENTE').toUpperCase();
  const nw = fontB.widthOfTextAtSize(nameStr, 9);
  page.drawText(nameStr, { x: sigX + (sigCW - nw) / 2, y, size: 9, font: fontB, color: DARK });
  y -= 12;
  const ag = 'DE ACORDO';
  const aw = fontR.widthOfTextAtSize(ag, 8);
  page.drawText(ag, { x: sigX + (sigCW - aw) / 2, y, size: 8, font: fontR, color: GRAY });

  // ══════════════════════════════════════
  // RODAPÉ EM TODAS AS PÁGINAS
  // ══════════════════════════════════════
  const footerText = `${emp.nome} · ${emp.endereco} · ${emp.cidade} · ${emp.whatsapp} · ${emp.instagram}`;
  pages.forEach((p, i) => {
    const fw = fontR.widthOfTextAtSize(footerText, 7);
    p.drawText(footerText, { x: (PAGE_W - fw) / 2, y: 22, size: 7, font: fontR, color: GRAY });
    const pg = `Página ${i + 1} de ${pages.length}`;
    const pw = fontR.widthOfTextAtSize(pg, 7);
    p.drawText(pg, { x: PAGE_W - MARGIN - pw, y: 22, size: 7, font: fontR, color: GRAY });
  });

  return pdfDoc.save();
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido' });
  try {
    const dados = req.body || {};

    const fetchLogo = async () => {
      const host  = req.headers.host;
      const proto = host && host.includes('localhost') ? 'http' : 'https';
      const resp  = await fetch(`${proto}://${host}/logo.jpg`);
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
