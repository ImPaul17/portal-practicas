(() => {
  const assetBase = new URL('assets/pdf/', document.currentScript.src);
  const margin = 40;
  const tableWidth = 762;
  const columns = [71, 89, 400, 98, 104];
  const bottom = 558;
  const lineHeight = 12;
  const weekdays = ['LUNES', 'MARTES', 'MIÉRCOLES', 'JUEVES', 'VIERNES'];
  const title = 'FASE DE FORMACIÓN EN EMPRESA U ORGANISMO EQUIPARADO. FICHA SEMANAL DEL ALUMNADO';
  const afLegend = [
    'AF8. Utilizar, gestionar y documentar contenido de páginas web  |  AF9. Desplegar de forma segura redes cableadas y/o inalámbricas  |  AF10. Codificar tareas (algoritmia y scripts)',
    'AF11. Gestión de sistemas operativos de forma avanzada  |  AF12. Capacidad resolutiva ante las tareas a desarrollar  |  AF13. Uso de seguridad y privacidad en las tareas a desarrollar',
  ];
  let assetRequest;

  function loadAssets() {
    assetRequest ||= Promise.all(['DejaVuSans.ttf', 'cabecera.png'].map(async (name) => {
      const response = await fetch(new URL(name, assetBase));
      if (!response.ok) throw new Error('No se han podido cargar los recursos de la ficha. Recarga el portal e inténtalo de nuevo.');
      return new Uint8Array(await response.arrayBuffer());
    })).catch((error) => {
      assetRequest = undefined;
      throw error;
    });
    return assetRequest;
  }

  function base64(bytes) {
    let binary = '';
    for (let offset = 0; offset < bytes.length; offset += 16384) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + 16384));
    }
    return btoa(binary);
  }

  function spanishDate(key) {
    const [year, month, day] = key.split('-').map(Number);
    return new Date(year, month - 1, day);
  }

  function dateRange(days) {
    const first = spanishDate(days[0].date);
    const last = spanishDate(days[days.length - 1].date);
    const month = (date) => date.toLocaleDateString('es-ES', { month: 'long' });
    const firstMonth = first.getMonth() === last.getMonth() ? '' : ' de ' + month(first);
    return `${first.getDate()}${firstMonth} al ${last.getDate()} de ${month(last)} de ${last.getFullYear()}`;
  }

  // Keep the text as entered, including empty lines and indentation. Only wrap
  // to fit the cell, breaking at character level for long URLs or identifiers.
  function wrap(doc, value, width) {
    const result = [];
    for (const paragraph of value.split(/\r\n|\n|\r/)) {
      let line = '';
      for (const word of paragraph.replace(/\t/g, '    ').match(/[^ ]+| +/gu) || []) {
        if (line && doc.getTextWidth(line + word) > width) {
          result.push(line);
          line = '';
        }
        if (doc.getTextWidth(word) <= width) {
          line += word;
          continue;
        }
        for (const character of word) {
          if (line && doc.getTextWidth(line + character) > width) {
            result.push(line);
            line = '';
          }
          line += character;
        }
      }
      result.push(line);
    }
    return result;
  }

  function textLines(doc, lines, x, y, { align = 'left', step = lineHeight } = {}) {
    lines.forEach((line, index) => {
      if (line) doc.text(line, x, y + index * step, { align, baseline: 'top' });
    });
  }

  function reportHeader(doc, logo, weekNumber, days, details) {
    doc.rect(margin, 30, tableWidth, 84);
    const logoWidth = tableWidth - 24;
    const logoHeight = logoWidth * 70 / 758;
    doc.addImage(logo, 'PNG', margin + 12, 72 - logoHeight / 2, logoWidth, logoHeight);
    doc.setFont('helvetica', 'bold').setFontSize(11);
    textLines(doc, [title], margin + tableWidth / 2, 128, { align: 'center' });

    doc.setFont('Ficha', 'normal').setFontSize(10);
    const width = tableWidth / 2;
    const rows = [
      [`Semana ${weekNumber} · Del ${dateRange(days)}`, `Alumno/a: ${details.studentName || ''}`],
      [`Ciclo formativo: ${details.cycle || ''}`, `Centro de trabajo: ${details.company || ''}`],
      [`Tutor docente: ${details.schoolTutor || ''}`, `Tutor laboral: ${details.companyTutor || ''}`],
    ];
    let y = 142;
    for (const row of rows) {
      const cells = row.map((value) => wrap(doc, value, width - 18));
      const height = Math.max(23, Math.max(...cells.map((lines) => lines.length)) * lineHeight + 10);
      cells.forEach((lines, index) => {
        const x = margin + index * width;
        doc.rect(x, y, width, height);
        textLines(doc, lines, x + 9, y + 6);
      });
      y += height;
    }
    if (y > bottom - 75) throw new Error('Los datos de la cabecera son demasiado largos para la ficha.');
    return y + 4;
  }

  function tableHeader(doc, y) {
    const headings = [['DÍA'], ['(P) PRESENCIAL', '(T) TELETRABAJO'], ['ACTIVIDADES FORMATIVAS'], ['HORARIO'], ['OBSERVACIONES']];
    let x = margin;
    columns.forEach((width, index) => {
      doc.rect(x, y, width, 28);
      doc.setFont('helvetica', 'bold').setFontSize(index === 1 ? 8 : 10);
      textLines(doc, headings[index], x + width / 2, y + (index === 1 ? 5 : 9), { align: 'center', step: 9 });
      x += width;
    });
    doc.setFont('Ficha', 'normal').setFontSize(9.3);
    return y + 28;
  }

  function dayRow(doc, day, index, y, lines, height, continued) {
    let x = margin;
    columns.forEach((width) => {
      doc.rect(x, y, width, height);
      x += width;
    });
    const [year, month, date] = day.date.split('-');
    const center = y + (height - (continued ? 3 : 2) * lineHeight) / 2;
    const label = [weekdays[index], `${date}/${month}/${year}`];
    if (continued) label.push('(continuación)');
    doc.setFont('helvetica', 'bold').setFontSize(8);
    textLines(doc, label, margin + columns[0] / 2, center, { align: 'center' });
    doc.setFont('Ficha', 'normal').setFontSize(9.3);
    textLines(doc, [day.modality || ''], margin + columns[0] + columns[1] / 2, y + height / 2 - 5, { align: 'center' });
    textLines(doc, lines, margin + columns[0] + columns[1] + 7, y + 8);
    const hours = [day.start, day.end].filter(Boolean).join(' - ');
    const hoursX = margin + columns[0] + columns[1] + columns[2] + columns[3] / 2;
    textLines(doc, [hours], hoursX, y + height / 2 - 5, { align: 'center' });
    const afX = margin + tableWidth - columns[4] / 2;
    const afLines = wrap(doc, (day.af || []).join('  '), columns[4] - 14);
    textLines(doc, afLines, afX, y + (height - afLines.length * lineHeight) / 2, { align: 'center' });
  }

  function footer(doc, y) {
    doc.setFont('Ficha', 'normal').setFontSize(8);
    for (const line of [...afLegend, 'Indicar en Observaciones si el alumnado no asiste y si la ausencia es justificada, así como el motivo.']) {
      const wrapped = wrap(doc, line, tableWidth);
      textLines(doc, wrapped, margin, y, { step: 10 });
      y += wrapped.length * 10 + 3;
    }
    y += 12;
    const labels = ['EL/LA ALUMNO/A', 'VºBº TUTOR DOCENTE', 'VºBº TUTOR LABORAL'];
    const width = tableWidth / 3;
    doc.setFont('helvetica', 'bold').setFontSize(9);
    labels.forEach((label, index) => {
      const x = margin + width * (index + 0.5);
      textLines(doc, [label], x, y, { align: 'center' });
      doc.line(x - 85, y + 42, x + 85, y + 42);
    });
  }

  function checkCharacters(doc, values) {
    const font = doc.getFont().metadata;
    for (const value of values) {
      for (const character of value) {
        if (character === '\n' || character === '\r' || character === '\t') continue;
        const code = character.codePointAt(0);
        if (code > 0xffff || !font.characterToGlyph(code)) {
          throw new Error(`La fuente PDF no admite el carácter «${character}». Revisa el registro o los datos de la ficha.`);
        }
      }
    }
  }

  window.generateWeeklyPdf = async ({ weekNumber, days, studentName, details = {} }) => {
    const Pdf = window.jspdf?.jsPDF;
    if (!Pdf) throw new Error('No se ha podido cargar el generador PDF. Recarga el portal e inténtalo de nuevo.');
    const [font, logo] = await loadAssets();
    const doc = new Pdf({ orientation: 'landscape', unit: 'pt', format: 'a4', putOnlyUsedFonts: true, compress: true });
    doc.setProperties({ title: `Ficha Semana ${weekNumber} FFEOE` });
    doc.addFileToVFS('DejaVuSans.ttf', base64(font));
    doc.addFont('DejaVuSans.ttf', 'Ficha', 'normal');
    doc.setFont('Ficha', 'normal').setFontSize(9.3);
    doc.setLineWidth(0.65);
    details = { studentName, ...details };
    checkCharacters(doc, [...days.map((day) => day.text), ...Object.values(details).filter((value) => typeof value === 'string')]);

    let y = tableHeader(doc, reportHeader(doc, logo, weekNumber, days, details));
    const newTablePage = () => {
      doc.addPage();
      y = tableHeader(doc, 30);
    };
    days.forEach((day, index) => {
      if (index === 2) newTablePage();
      const lines = wrap(doc, day.text, columns[2] - 14);
      let offset = 0;
      while (offset < lines.length) {
        const minHeight = index < 2 ? 112 : 87;
        if (bottom - y < minHeight) newTablePage();
        const capacity = Math.floor((bottom - y - 16) / lineHeight);
        const chunk = lines.slice(offset, offset + capacity);
        const height = Math.max(minHeight, chunk.length * lineHeight + 16);
        dayRow(doc, day, index, y, chunk, height, offset > 0);
        offset += chunk.length;
        y += height;
        if (offset < lines.length) newTablePage();
      }
    });

    if (y + 125 > bottom) {
      doc.addPage();
      y = 30;
    } else {
      y += 16;
    }
    footer(doc, y);
    doc.save(`Ficha Semana ${weekNumber} FFEOE.pdf`);
  };
})();
