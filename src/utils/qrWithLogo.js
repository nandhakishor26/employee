import QRCode from "qrcode";

/**
 * Generates a high-error-correction (Level H) scannable QR code data URL
 * pointing to `/verify/<verification_code>` with the GramBasket logo centered in the middle.
 */
export async function generateBrandedVerifyQrDataUrl(verifyUrl, size = 280) {
  if (!verifyUrl) return "";
  try {
    const rawQrDataUrl = await QRCode.toDataURL(verifyUrl, {
      errorCorrectionLevel: "H",
      width: size,
      margin: 2,
      color: {
        dark: "#0f172a",
        light: "#ffffff",
      },
    });

    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");

    const loadImg = (src) =>
      new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
      });

    const qrImg = await loadImg(rawQrDataUrl);
    ctx.drawImage(qrImg, 0, 0, size, size);

    try {
      const logoImg = await loadImg("/logo.png");
      const padSize = Math.round(size * 0.24);
      const logoSize = Math.round(size * 0.19);
      const px = Math.round((size - padSize) / 2);
      const py = Math.round((size - padSize) / 2);
      const lx = Math.round((size - logoSize) / 2);
      const ly = Math.round((size - logoSize) / 2);

      // Clean white rounded badge behind logo so Level-H QR remains 100% scannable
      const r = 8;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(px + r, py);
      ctx.arcTo(px + padSize, py, px + padSize, py + padSize, r);
      ctx.arcTo(px + padSize, py + padSize, px, py + padSize, r);
      ctx.arcTo(px, py + padSize, px, py, r);
      ctx.arcTo(px, py, px + padSize, py, r);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.drawImage(logoImg, lx, ly, logoSize, logoSize);
    } catch {
      // Fallback: QR without center logo still renders cleanly
    }

    return canvas.toDataURL("image/png");
  } catch {
    return "";
  }
}

export function buildVerifyUrl(verificationCode, employeeCode = "") {
  const code = encodeURIComponent(verificationCode || employeeCode || "GBT");
  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin}/verify/${code}`;
  }
  return `https://employee.grambasket.in/verify/${code}`;
}
