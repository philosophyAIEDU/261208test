import type { DifficultyLevel, QuizQuestion } from "@/types/quiz";

const CIRCLED_NUMBERS = ["①", "②", "③", "④", "⑤", "⑥", "⑦", "⑧"];

export interface ExportQuizOptions {
  title: string;
  difficulty: DifficultyLevel;
  questions: QuizQuestion[];
  includeAnswers: boolean;
}

function sanitizeFileName(raw: string): string {
  const cleaned = raw
    .replace(/[\\/:*?"<>|]/g, "")
    .replace(/\s+/g, "_")
    .trim();
  return cleaned || "변형_모의고사";
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportQuizToWord({
  title,
  difficulty,
  questions,
  includeAnswers,
}: ExportQuizOptions): Promise<void> {
  const {
    AlignmentType,
    BorderStyle,
    Document,
    HeadingLevel,
    Packer,
    PageBreak,
    Paragraph,
    ShadingType,
    TextRun,
  } = await import("docx");

  const difficultyLabel =
    difficulty === "harder" ? "심화 변형 모의고사" : "동일 수준 변형 모의고사";
  const dateLabel = new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date());

  const children: InstanceType<typeof Paragraph>[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      heading: HeadingLevel.TITLE,
      spacing: { after: 120 },
      children: [
        new TextRun({
          text: title,
          bold: true,
          size: 32,
          font: "Malgun Gothic",
          color: "0F172A",
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 320 },
      border: {
        bottom: {
          style: BorderStyle.SINGLE,
          size: 8,
          color: "CBD5E1",
        },
      },
      children: [
        new TextRun({
          text: `${difficultyLabel}  |  총 ${questions.length}문항  |  ${dateLabel}`,
          size: 20,
          font: "Malgun Gothic",
          color: "475569",
        }),
      ],
    }),
  ];

  // Question Section
  for (const q of questions) {
    children.push(
      new Paragraph({
        spacing: { before: 240, after: 100 },
        children: [
          new TextRun({
            text: `${q.questionNumber}. `,
            bold: true,
            size: 24,
            font: "Malgun Gothic",
            color: "1E293B",
          }),
          new TextRun({
            text: `[${q.detectedFormat}]`,
            size: 18,
            font: "Malgun Gothic",
            color: "4F46E5",
          }),
        ],
      })
    );

    if (q.passage.trim().length > 0) {
      const passageLines = q.passage.split("\n");
      passageLines.forEach((line, idx) => {
        children.push(
          new Paragraph({
            spacing: {
              before: idx === 0 ? 80 : 0,
              after: idx === passageLines.length - 1 ? 140 : 60,
              line: 320,
            },
            indent: { left: 240, right: 240 },
            shading: {
              type: ShadingType.CLEAR,
              color: "auto",
              fill: "F8FAFC",
            },
            border: {
              top:
                idx === 0
                  ? { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" }
                  : undefined,
              bottom:
                idx === passageLines.length - 1
                  ? { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" }
                  : undefined,
              left: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
              right: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
            },
            children: [
              new TextRun({
                text: line,
                size: 21,
                font: "Malgun Gothic",
                color: "1E293B",
              }),
            ],
          })
        );
      });
    }

    children.push(
      new Paragraph({
        spacing: { before: 60, after: 140, line: 320 },
        children: [
          new TextRun({
            text: q.questionText,
            bold: true,
            size: 22,
            font: "Malgun Gothic",
            color: "0F172A",
          }),
        ],
      })
    );

    q.options.forEach((option, optionIdx) => {
      const symbol = CIRCLED_NUMBERS[optionIdx] ?? `${optionIdx + 1}.`;
      children.push(
        new Paragraph({
          spacing: { after: 80, line: 300 },
          indent: { left: 280 },
          children: [
            new TextRun({
              text: `${symbol}  ${option}`,
              size: 21,
              font: "Malgun Gothic",
              color: "1E293B",
            }),
          ],
        })
      );
    });
  }

  // Optional Answer & Explanation Section
  if (includeAnswers) {
    children.push(
      new Paragraph({
        children: [new PageBreak()],
      }),
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { after: 200 },
        border: {
          bottom: {
            style: BorderStyle.SINGLE,
            size: 8,
            color: "4F46E5",
          },
        },
        children: [
          new TextRun({
            text: "정답 및 상세 해설",
            bold: true,
            size: 28,
            font: "Malgun Gothic",
            color: "1E1B4B",
          }),
        ],
      })
    );

    // Quick Answer Summary Line
    const quickSummary = questions
      .map(
        (q) =>
          `${q.questionNumber}번: ${
            CIRCLED_NUMBERS[q.correctAnswerIndex] ?? `${q.correctAnswerIndex + 1}번`
          }`
      )
      .join("   |   ");

    children.push(
      new Paragraph({
        spacing: { before: 80, after: 240 },
        shading: {
          type: ShadingType.CLEAR,
          color: "auto",
          fill: "EEF2FF",
        },
        indent: { left: 160, right: 160 },
        children: [
          new TextRun({
            text: `빠른 정답표:  ${quickSummary}`,
            bold: true,
            size: 21,
            font: "Malgun Gothic",
            color: "312E81",
          }),
        ],
      })
    );

    for (const q of questions) {
      const answerSymbol =
        CIRCLED_NUMBERS[q.correctAnswerIndex] ?? `${q.correctAnswerIndex + 1}번`;

      children.push(
        new Paragraph({
          spacing: { before: 200, after: 80 },
          children: [
            new TextRun({
              text: `${q.questionNumber}번 문항  `,
              bold: true,
              size: 22,
              font: "Malgun Gothic",
              color: "0F172A",
            }),
            new TextRun({
              text: `정답: ${answerSymbol}`,
              bold: true,
              size: 22,
              font: "Malgun Gothic",
              color: "059669",
            }),
          ],
        }),
        new Paragraph({
          spacing: { after: 100, line: 300 },
          indent: { left: 160 },
          children: [
            new TextRun({
              text: "[상세 해설] ",
              bold: true,
              size: 20,
              font: "Malgun Gothic",
              color: "334155",
            }),
            new TextRun({
              text: q.explanation,
              size: 20,
              font: "Malgun Gothic",
              color: "334155",
            }),
          ],
        }),
        new Paragraph({
          spacing: { after: 140, line: 300 },
          indent: { left: 160 },
          children: [
            new TextRun({
              text: "[기출 출제 원리 분석] ",
              bold: true,
              size: 20,
              font: "Malgun Gothic",
              color: "4338CA",
            }),
            new TextRun({
              text: q.structureAnalysis,
              size: 20,
              font: "Malgun Gothic",
              color: "3730A3",
            }),
          ],
        })
      );
    }
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 1134, // 20mm
              right: 1134,
              bottom: 1134,
              left: 1134,
            },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const suffix = includeAnswers ? "_해설포함" : "_문제지";
  triggerBlobDownload(blob, `${sanitizeFileName(title)}${suffix}.docx`);
}

export async function exportElementToPdf(
  element: HTMLElement,
  title: string,
  includeAnswers: boolean
): Promise<void> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import("html2canvas"),
    import("jspdf"),
  ]);

  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    backgroundColor: "#ffffff",
    logging: false,
    windowWidth: element.scrollWidth,
  });

  const imgData = canvas.toDataURL("image/png");
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidthMm = 210;
  const pageHeightMm = 297;
  const marginMm = 12;
  const usableWidthMm = pageWidthMm - marginMm * 2;
  const usableHeightMm = pageHeightMm - marginMm * 2;

  const imgHeightMm = (canvas.height * usableWidthMm) / canvas.width;
  let heightLeftMm = imgHeightMm;
  let positionY = marginMm;

  pdf.addImage(imgData, "PNG", marginMm, positionY, usableWidthMm, imgHeightMm);
  heightLeftMm -= usableHeightMm;

  while (heightLeftMm > 0) {
    positionY = marginMm - (imgHeightMm - heightLeftMm);
    pdf.addPage();
    pdf.addImage(imgData, "PNG", marginMm, positionY, usableWidthMm, imgHeightMm);
    heightLeftMm -= usableHeightMm;
  }

  const suffix = includeAnswers ? "_해설포함" : "_문제지";
  pdf.save(`${sanitizeFileName(title)}${suffix}.pdf`);
}
