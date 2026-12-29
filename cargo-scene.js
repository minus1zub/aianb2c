// The three visible faces share a perspective and rotate about the parcel centre.
// Keep yaw between -90 and 0 and pitch negative so the back never shows.
export function createCargoScene(parcel, { reducedMotion }) {
  const stops = [
    [0, -19, -32, -8, 0, 0, 1],
    [0.24, -27, -14, 4, -7, 4, 0.91],
    [0.46, -10, -72, -3, 3, -4, 1.05],
    [0.7, -24, -42, 8, 8, 5, 0.78],
    [1, -12, -19, 0, 0, 6, 1.04],
  ];
  const shipment = parcel.parentElement;
  return {
    setProgress(progress) {
      const end = stops.findIndex((row, i) => i > 0 && row[0] >= progress);
      const a = stops[end - 1],
        b = stops[end];
      const t = (progress - a[0]) / (b[0] - a[0]);
      const [, pitch, yaw, roll, x, y, scale] = a.map(
        (v, i) => v + (b[i] - v) * t,
      );
      parcel.style.transform = `translate(${x}%,${y}%) scale(${scale}) rotateZ(${roll}deg) rotateX(${pitch}deg) rotateY(${yaw}deg)`;
    },
    pause() {
      shipment.style.animationPlayState = "paused";
    },
    resume() {
      if (!reducedMotion) shipment.style.animationPlayState = "running";
    },
  };
}
