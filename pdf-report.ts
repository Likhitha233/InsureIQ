import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { SavedPredictionDTO } from "@/lib/ml/types";
import {
  formatPredictionDate,
  formatRegion,
  formatSex,
  formatSignedUSD,
  formatSmoker,
  formatUSD,
  getOrdinal,
} from "@/lib/validation";

// Ensure characters fit WinAnsi (StandardFonts.Helvetica) cleanly
function toAsciiSafe(text: string): string {
  return text
    .replace(/—/g, "--")
    .replace(/–/g, "-")
    .replace(/→/g, "->")
    .replace(/≥/g, ">=")
    .replace(/≤/g, "<=")
    .replace(/²/g, "2")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\x20-\x7E]/g, " ");
}

function wrapLines(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const clean = toAsciiSafe(text);
  const words = clean.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawSectionHeading(
  page: PDFPage,
  title: string,
  x: number,
  y: number,
  width: number,
  bold: PDFFont
) {
  page.drawText(toAsciiSafe(title.toUpperCase()), {
    x,
    y,
    size: 8.5,
    font: bold,
    color: rgb(0.114, 0.306, 0.847),
  });
  page.drawLine({
    start: { x, y: y - 5 },
    end: { x: x + width, y: y - 5 },
    thickness: 0.8,
    color: rgb(0.79, 0.85, 0.94),
  });
}

export async function generatePredictionPdf(
  prediction: SavedPredictionDTO
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`InsureIQ Prediction Report - ${prediction.referenceCode}`);
  doc.setAuthor("InsureIQ - Smart Insurance Premium Prediction");
  doc.setSubject("Estimated Annual US Health Insurance Charge Report (USD)");

  const page = doc.addPage([612, 792]); // US Letter
  const { width, height } = page.getSize();
  const margin = 42;
  const contentWidth = width - margin * 2;

  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const navy = rgb(0.059, 0.09, 0.165);
  const slate = rgb(0.28, 0.34, 0.43);
  const muted = rgb(0.42, 0.47, 0.55);
  const primaryBlue = rgb(0.114, 0.306, 0.847);
  const deepBlue = rgb(0.075, 0.21, 0.62);
  const iceBlue = rgb(0.937, 0.965, 1.0);
  const cardBorder = rgb(0.84, 0.89, 0.95);
  const softGray = rgb(0.965, 0.976, 0.992);
  const emerald = rgb(0.02, 0.588, 0.412);
  const rose = rgb(0.863, 0.149, 0.149);
  const white = rgb(1, 1, 1);

  // Top Header Banner
  const headerH = 68;
  page.drawRectangle({
    x: 0,
    y: height - headerH,
    width,
    height: headerH,
    color: deepBlue,
  });
  page.drawRectangle({
    x: 0,
    y: height - headerH - 4,
    width,
    height: 4,
    color: rgb(0.23, 0.51, 0.96),
  });

  // Simple geometric shield badge in header
  page.drawRectangle({
    x: margin,
    y: height - 50,
    width: 30,
    height: 30,
    color: rgb(0.22, 0.45, 0.93),
    borderColor: rgb(0.65, 0.79, 0.99),
    borderWidth: 1,
  });
  page.drawText("IQ", {
    x: margin + 8,
    y: height - 40,
    size: 12.5,
    font: bold,
    color: white,
  });

  page.drawText("InsureIQ", {
    x: margin + 40,
    y: height - 32,
    size: 17,
    font: bold,
    color: white,
  });
  page.drawText("Smart Insurance Premium Prediction  |  ML Estimate Report (USD)", {
    x: margin + 40,
    y: height - 46,
    size: 8.5,
    font,
    color: rgb(0.84, 0.91, 1.0),
  });

  // Right-side reference block
  const refText = `Ref: ${prediction.referenceCode}`;
  const dateText = `Date: ${formatPredictionDate(prediction.createdAt)}`;
  page.drawText(toAsciiSafe(refText), {
    x: width - margin - bold.widthOfTextAtSize(refText, 9),
    y: height - 31,
    size: 9,
    font: bold,
    color: white,
  });
  page.drawText(toAsciiSafe(dateText), {
    x: width - margin - font.widthOfTextAtSize(dateText, 8.2),
    y: height - 44,
    size: 8.2,
    font,
    color: rgb(0.84, 0.91, 1.0),
  });

  let y = height - headerH - 20;

  if (prediction.customerLabel) {
    page.drawText(toAsciiSafe(`Profile Label: ${prediction.customerLabel}`), {
      x: margin,
      y,
      size: 9,
      font: bold,
      color: slate,
    });
    y -= 12;
  }

  // Hero Estimate Box
  const heroH = 82;
  page.drawRectangle({
    x: margin,
    y: y - heroH,
    width: contentWidth,
    height: heroH,
    color: iceBlue,
    borderColor: rgb(0.72, 0.83, 0.98),
    borderWidth: 1,
  });

  page.drawText("YOUR ESTIMATED ANNUAL INSURANCE PREMIUM (USD)", {
    x: margin + 16,
    y: y - 19,
    size: 7.8,
    font: bold,
    color: primaryBlue,
  });
  page.drawText(formatUSD(prediction.annualPremium), {
    x: margin + 16,
    y: y - 49,
    size: 27,
    font: bold,
    color: navy,
  });
  page.drawText(
    toAsciiSafe(
      `Estimated US annual insurance charge  |  ${getOrdinal(prediction.explanation.datasetPercentile)} percentile of dataset`
    ),
    {
      x: margin + 16,
      y: y - 67,
      size: 8,
      font,
      color: slate,
    }
  );

  // Vertical divider inside hero box
  const dividerX = margin + 286;
  page.drawLine({
    start: { x: dividerX, y: y - 12 },
    end: { x: dividerX, y: y - heroH + 12 },
    thickness: 0.8,
    color: rgb(0.75, 0.84, 0.96),
  });

  // Right metrics inside hero box
  const metaRows: Array<[string, string]> = [
    ["Monthly Equivalent", `${formatUSD(prediction.monthlyPremium)} / mo`],
    ["Prediction Model", prediction.modelName],
    ["Cost Tier", `${prediction.riskTier} Tier`],
    ["Currency", "US Dollars ($)"],
  ];
  let my = y - 19;
  for (const [label, val] of metaRows) {
    page.drawText(toAsciiSafe(label), {
      x: dividerX + 14,
      y: my,
      size: 7.8,
      font,
      color: muted,
    });
    const safeVal = toAsciiSafe(val);
    page.drawText(safeVal, {
      x: margin + contentWidth - 14 - bold.widthOfTextAtSize(safeVal, 8.2),
      y: my,
      size: 8.2,
      font: bold,
      color: navy,
    });
    my -= 16;
  }

  y -= heroH + 22;

  // Section 1: Customer Details Summary
  drawSectionHeading(page, "Customer Details Summary", margin, y, contentWidth, bold);
  y -= 13;

  const details: Array<[string, string]> = [
    ["Age", `${prediction.age} years`],
    ["Gender", formatSex(prediction.sex)],
    ["Body Mass Index (BMI)", `${prediction.bmi.toFixed(1)} (${prediction.explanation.bmiCategory})`],
    [
      "Number of Children",
      `${prediction.children} ${prediction.children === 1 ? "dependent" : "dependents"}`,
    ],
    ["Smoking Status", formatSmoker(prediction.smoker)],
    ["Geographic Region (US)", formatRegion(prediction.region)],
  ];

  const colW = (contentWidth - 16) / 3;
  const cellH = 34;
  for (let i = 0; i < details.length; i++) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const cx = margin + col * (colW + 8);
    const cy = y - row * (cellH + 6) - cellH;
    page.drawRectangle({
      x: cx,
      y: cy,
      width: colW,
      height: cellH,
      color: softGray,
      borderColor: cardBorder,
      borderWidth: 0.7,
    });
    page.drawText(toAsciiSafe(details[i][0]), {
      x: cx + 10,
      y: cy + 20,
      size: 7.3,
      font,
      color: muted,
    });
    page.drawText(toAsciiSafe(details[i][1]), {
      x: cx + 10,
      y: cy + 7.5,
      size: 9,
      font: bold,
      color: navy,
    });
  }

  y -= cellH * 2 + 6 + 22;

  // Section 2: Important Factors Influencing Prediction (Exact SHAP)
  drawSectionHeading(
    page,
    `Important Factors Influencing Prediction (Exact SHAP vs. ${formatUSD(prediction.baseValue)} Baseline)`,
    margin,
    y,
    contentWidth,
    bold
  );
  y -= 15;

  const contribs = prediction.explanation.contributions;
  const maxAbs = Math.max(...contribs.map((c) => Math.abs(c.impactUsd)), 100);
  const barCenterX = margin + 320;
  const barMaxHalfW = 104;

  // Table header row
  page.drawText("Factor", { x: margin + 4, y, size: 7.6, font: bold, color: muted });
  page.drawText("Input Value", { x: margin + 120, y, size: 7.6, font: bold, color: muted });
  page.drawText("Impact Direction", { x: barCenterX - 30, y, size: 7.6, font: bold, color: muted });
  const impHdr = "USD Impact";
  page.drawText(impHdr, {
    x: margin + contentWidth - 4 - bold.widthOfTextAtSize(impHdr, 7.6),
    y,
    size: 7.6,
    font: bold,
    color: muted,
  });
  y -= 6;

  for (let i = 0; i < contribs.length; i++) {
    const c = contribs[i];
    const rowH = 19;
    const ry = y - rowH;
    if (i % 2 === 0) {
      page.drawRectangle({
        x: margin,
        y: ry,
        width: contentWidth,
        height: rowH,
        color: softGray,
      });
    }
    page.drawText(toAsciiSafe(c.label), {
      x: margin + 4,
      y: ry + 6.2,
      size: 8.2,
      font: bold,
      color: navy,
    });
    page.drawText(toAsciiSafe(c.displayValue), {
      x: margin + 120,
      y: ry + 6.2,
      size: 7.8,
      font,
      color: slate,
    });

    // Center zero tick line
    page.drawLine({
      start: { x: barCenterX, y: ry + 2.5 },
      end: { x: barCenterX, y: ry + rowH - 2.5 },
      thickness: 0.7,
      color: rgb(0.65, 0.72, 0.82),
    });

    const barW = Math.max(2, (Math.abs(c.impactUsd) / maxAbs) * barMaxHalfW);
    const barColor =
      c.impactUsd > 25 ? rose : c.impactUsd < -25 ? emerald : rgb(0.55, 0.62, 0.72);
    page.drawRectangle({
      x: c.impactUsd >= 0 ? barCenterX : barCenterX - barW,
      y: ry + 5.5,
      width: barW,
      height: 8,
      color: barColor,
    });

    const signed = formatSignedUSD(c.impactUsd);
    page.drawText(signed, {
      x: margin + contentWidth - 4 - bold.widthOfTextAtSize(signed, 8.2),
      y: ry + 6.2,
      size: 8.2,
      font: bold,
      color: barColor,
    });
    y = ry;
  }

  // Baseline reconciliation note
  y -= 13;
  page.drawText(
    toAsciiSafe(
      `Model baseline (${formatUSD(prediction.baseValue)}) + sum of 6 exact Shapley factor contributions = ${formatUSD(prediction.explanation.rawPrediction)} raw estimate.`
    ),
    {
      x: margin,
      y,
      size: 7.5,
      font,
      color: muted,
    }
  );

  y -= 22;

  // Section 3: Explanation of Result
  drawSectionHeading(page, "Explanation of the Result", margin, y, contentWidth, bold);
  y -= 15;

  const summaryLines = wrapLines(prediction.explanation.summaryText, font, 8.5, contentWidth - 20);
  const expBoxH = summaryLines.length * 11.8 + 14;
  page.drawRectangle({
    x: margin,
    y: y - expBoxH + 8,
    width: contentWidth,
    height: expBoxH,
    color: softGray,
    borderColor: cardBorder,
    borderWidth: 0.7,
  });
  let sy = y - 6;
  for (const line of summaryLines) {
    page.drawText(line, { x: margin + 10, y: sy, size: 8.5, font, color: navy });
    sy -= 11.8;
  }

  y -= expBoxH + 16;

  // Section 4: 4-Model Comparison for this Profile
  drawSectionHeading(
    page,
    "All Trained Algorithms Comparison (This Profile)",
    margin,
    y,
    contentWidth,
    bold
  );
  y -= 15;

  const consensus = prediction.explanation.modelConsensus;
  page.drawText("Algorithm", { x: margin + 6, y, size: 7.8, font: bold, color: muted });
  page.drawText("Status", { x: margin + 188, y, size: 7.8, font: bold, color: muted });
  page.drawText("CV RMSE", { x: margin + 275, y, size: 7.8, font: bold, color: muted });
  page.drawText("Test R2", { x: margin + 350, y, size: 7.8, font: bold, color: muted });
  const annHdr = "Annual Est.";
  const moHdr = "Monthly";
  page.drawText(annHdr, {
    x: margin + 455 - bold.widthOfTextAtSize(annHdr, 7.8),
    y,
    size: 7.8,
    font: bold,
    color: muted,
  });
  page.drawText(moHdr, {
    x: margin + contentWidth - 6 - bold.widthOfTextAtSize(moHdr, 7.8),
    y,
    size: 7.8,
    font: bold,
    color: muted,
  });
  y -= 7;

  for (let i = 0; i < consensus.length; i++) {
    const m = consensus[i];
    const rowH = 19;
    const ry = y - rowH;
    page.drawRectangle({
      x: margin,
      y: ry,
      width: contentWidth,
      height: rowH,
      color: m.isSelected ? iceBlue : i % 2 === 0 ? white : softGray,
      borderColor: m.isSelected ? rgb(0.72, 0.83, 0.98) : white,
      borderWidth: m.isSelected ? 0.6 : 0,
    });
    page.drawText(toAsciiSafe(m.name), {
      x: margin + 6,
      y: ry + 6,
      size: 8.3,
      font: m.isSelected ? bold : font,
      color: navy,
    });
    page.drawText(m.isSelected ? "Selected (Best CV)" : "Compared", {
      x: margin + 188,
      y: ry + 6,
      size: 7.8,
      font: m.isSelected ? bold : font,
      color: m.isSelected ? primaryBlue : muted,
    });
    page.drawText(formatUSD(m.cvRmse, 0), {
      x: margin + 275,
      y: ry + 6,
      size: 8,
      font,
      color: slate,
    });
    page.drawText(m.testR2.toFixed(4), {
      x: margin + 350,
      y: ry + 6,
      size: 8,
      font,
      color: slate,
    });
    const annStr = formatUSD(m.annualPremium);
    const moStr = formatUSD(m.monthlyPremium);
    page.drawText(annStr, {
      x: margin + 455 - (m.isSelected ? bold : font).widthOfTextAtSize(annStr, 8.2),
      y: ry + 6,
      size: 8.2,
      font: m.isSelected ? bold : font,
      color: navy,
    });
    page.drawText(moStr, {
      x: margin + contentWidth - 6 - font.widthOfTextAtSize(moStr, 8),
      y: ry + 6,
      size: 8,
      font,
      color: slate,
    });
    y = ry;
  }

  // Footer Disclaimer Box
  const disclaimerText =
    "IMPORTANT DISCLAIMER: This report presents an estimated annual US medical insurance charge expressed in US Dollars ($), " +
    "generated by a Machine Learning model trained on the historical US Medical Cost Personal Dataset (insurance.csv, 1,337 deduplicated records). " +
    "It is provided strictly for educational and analytical estimation purposes and is NOT an official insurer quote, underwriting offer, " +
    "medical advice, or actual membership fee. This model reflects US historical data only and does not predict Indian or other non-US insurance prices.";
  const discLines = wrapLines(disclaimerText, font, 7.2, contentWidth - 20);
  const discH = discLines.length * 10 + 12;
  const discY = 36;

  page.drawRectangle({
    x: margin,
    y: discY,
    width: contentWidth,
    height: discH,
    color: rgb(0.98, 0.985, 0.995),
    borderColor: cardBorder,
    borderWidth: 0.7,
  });

  let dy = discY + discH - 13;
  for (const line of discLines) {
    page.drawText(line, { x: margin + 10, y: dy, size: 7.2, font, color: muted });
    dy -= 10;
  }

  page.drawText(
    `Generated by InsureIQ v${prediction.modelVersion}  |  Model: ${toAsciiSafe(prediction.modelName)}`,
    {
      x: margin,
      y: 21,
      size: 7,
      font,
      color: muted,
    }
  );
  const pageLabel = "Page 1 of 1";
  page.drawText(pageLabel, {
    x: width - margin - font.widthOfTextAtSize(pageLabel, 7),
    y: 21,
    size: 7,
    font,
    color: muted,
  });

  return doc.save();
}
