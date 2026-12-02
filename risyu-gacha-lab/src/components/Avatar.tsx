// レイヤー合成：全パーツは64×96の同一座標で重ねる。整数倍＋最近傍で拡大。
export function Avatar({ layers, scale = 3 }: { layers?: string[]; scale?: number }) {
  const w = 64 * scale, h = 96 * scale;
  const srcs = layers ?? ["/avatar/base_body.png"];
  return (
    <div className="relative" style={{ width: w, height: h }}>
      {srcs.map((src, i) => (
        <img key={src + i} src={src} alt="" className="pixel-img absolute inset-0" style={{ width: w, height: h }} />
      ))}
    </div>
  );
}
