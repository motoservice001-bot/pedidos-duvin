// Gera PDF da tela controlando a quebra de página: cada bloco (card, tabela,
// gráfico) é renderizado separado e nunca é cortado no meio — se não couber
// no restante da página, vai inteiro para a próxima.
export async function gerarPdfDoElemento(el: HTMLElement, nomeArquivo: string) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import("html2canvas-pro"),
    import("jspdf"),
  ]);
  const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 10;
  const usableW = pageW - margin * 2;
  const usableH = pageH - margin * 2;
  const pxPerMm = el.offsetWidth / usableW;
  const maxBlockPx = usableH * pxPerMm;

  // Quebra o conteúdo em blocos que cabem numa página, descendo nos filhos
  // quando um bloco é alto demais (ex.: página inteira -> header + cards).
  const blocks: HTMLElement[] = [];
  const walk = (node: HTMLElement) => {
    const kids = Array.from(node.children).filter(
      (c): c is HTMLElement => c instanceof HTMLElement && c.offsetHeight > 0,
    );
    if (node.offsetHeight <= maxBlockPx || kids.length === 0) {
      blocks.push(node);
      return;
    }
    for (const kid of kids) walk(kid);
  };
  walk(el);

  let y = margin;
  for (const block of blocks) {
    const canvas = await html2canvas(block, { scale: 2, backgroundColor: "#ffffff", useCORS: true });
    const imgW = usableW;
    const imgH = (canvas.height * imgW) / canvas.width;
    if (imgH > usableH) {
      // Bloco maior que uma página (tabela muito longa): fatia em páginas.
      const img = canvas.toDataURL("image/png");
      if (y > margin) {
        pdf.addPage();
        y = margin;
      }
      let offset = 0;
      while (offset < imgH) {
        pdf.addImage(img, "PNG", margin, margin - offset, imgW, imgH);
        offset += usableH;
        if (offset < imgH) pdf.addPage();
      }
      y = margin + (imgH % usableH || usableH);
      if (y >= pageH - margin) {
        pdf.addPage();
        y = margin;
      }
      continue;
    }
    if (y + imgH > pageH - margin) {
      pdf.addPage();
      y = margin;
    }
    pdf.addImage(canvas.toDataURL("image/png"), "PNG", margin, y, imgW, imgH);
    y += imgH + (block.tagName === "TR" ? 0 : 4);
  }
  pdf.save(nomeArquivo);
}
