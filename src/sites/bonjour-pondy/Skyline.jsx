/* -------------------------------------------------------------------------
   Hero Architectural Doodle Art for Bonjour Pondy.
   Handcrafted, highly detailed, and consistent architectural vector illustration:
   - Curated landmarks with generous breathing room
   - Consistent stroke weights (1.2px / 1.4px dark slate) & unified palette
   - Meticulous micro-details: individual leaves, overlapping terracotta tiles,
     louvered French shutters, wrought-iron balconies, turned teak pillars
   ------------------------------------------------------------------------- */

export const ink = '#1e242b'
export const white = '#ffffff'
export const cream = '#fffcf2'
const ochre = '#e5ba45'
export const terracotta = '#c84b2c'
const frenchTeal = '#246b5a'
const frenchTealDark = '#15483c'
const rosePink = '#e6988f'
export const gold = '#f5b000'
export const pink = '#ff5fa2'
export const teal = '#0b9c9c'
export const leaf = '#1e6f42'
const leafLight = '#2ea85c'
const leafDark = '#124727'

/* =========================================================================
   1. French Colonial Villa (White Town Hotel Particulier)
   Features authentic 2-story stucco facade, louvered persiennes shutters,
   filigree wrought-iron balconies, parapet balustrade, and cascading bougainvillea.
   ========================================================================= */
export const FrenchMansion = ({ wall = ochre, shutters = frenchTeal, width = 138, height = 118 }) => (
  <g>
    {/* Ground shadow */}
    <ellipse cx="0" cy="0" rx={width * 0.54} ry="4" fill="rgba(20, 25, 30, 0.2)" />

    {/* Main Facade */}
    <rect x={-width / 2} y={-height} width={width} height={height} fill={wall} stroke={ink} strokeWidth="1.3" />

    {/* Rusticated White Quoins (Corner Stones) */}
    {[-width / 2, width / 2 - 9].map((qx, i) => (
      <g key={`quoin-${i}`}>
        {[0, 15, 30, 45, 60, 75, 90, 105].map((qy) => (
          <rect
            key={qy}
            x={qx}
            y={-height + qy}
            width={qy % 30 === 0 ? 9 : 6.5}
            height="12"
            fill={cream}
            stroke={ink}
            strokeWidth="0.8"
          />
        ))}
      </g>
    ))}

    {/* Floor Dividing Stringcourse Cornice */}
    <rect x={-width / 2 - 4} y={-height * 0.52} width={width + 8} height="6.5" fill={cream} stroke={ink} strokeWidth="1" />
    <line x1={-width / 2 - 4} y1={-height * 0.52 + 4.5} x2={width / 2 + 4} y2={-height * 0.52 + 4.5} stroke="#dcd2be" strokeWidth="0.8" />

    {/* Top Classical Cornice & Dentils */}
    <rect x={-width / 2 - 6} y={-height - 8} width={width + 12} height="8" fill={cream} stroke={ink} strokeWidth="1" />
    {Array.from({ length: 15 }).map((_, di) => (
      <rect key={di} x={-width / 2 + 3 + di * 9} y={-height - 3} width="4.5" height="3" fill="#cfc4ab" />
    ))}

    {/* Roof Terrace Balustrade */}
    <rect x={-width / 2 - 2} y={-height - 18} width={width + 4} height="10" fill="none" stroke={ink} strokeWidth="1.2" />
    <rect x={-width / 2 - 3} y={-height - 19} width={width + 6} height="3" fill={cream} stroke={ink} strokeWidth="1" />
    {Array.from({ length: 13 }).map((_, bi) => (
      <rect key={bi} x={-width / 2 + 5 + bi * 10} y={-height - 16} width="3.2" height="6" fill={cream} stroke={ink} strokeWidth="0.8" rx="0.5" />
    ))}

    {/* Upper Floor French Windows with Louvered Shutters (Persiennes) */}
    {[-44, 0, 44].map((wx) => (
      <g key={`win-${wx}`}>
        {/* Recessed Window Opening */}
        <rect x={wx - 10} y={-height + 15} width="20" height="32" rx="1.5" fill="#1b2420" stroke={ink} strokeWidth="1" />
        {/* White Stucco Architrave Surround */}
        <rect x={wx - 12} y={-height + 13} width="24" height="36" rx="2" fill="none" stroke={cream} strokeWidth="2.2" />
        <rect x={wx - 14} y={-height + 11} width="28" height="3" fill={cream} stroke={ink} strokeWidth="0.8" />

        {/* Left Louvered Shutter */}
        <g transform={`translate(${wx - 18} ${-height + 15})`}>
          <rect x="0" y="0" width="8" height="32" rx="1" fill={shutters} stroke={ink} strokeWidth="0.9" />
          {[5, 9, 13, 17, 21, 25, 29].map((sy) => (
            <line key={sy} x1="1.2" y1={sy} x2="6.8" y2={sy - 0.8} stroke={frenchTealDark} strokeWidth="0.9" />
          ))}
        </g>
        {/* Right Louvered Shutter */}
        <g transform={`translate(${wx + 10} ${-height + 15})`}>
          <rect x="0" y="0" width="8" height="32" rx="1" fill={shutters} stroke={ink} strokeWidth="0.9" />
          {[5, 9, 13, 17, 21, 25, 29].map((sy) => (
            <line key={sy} x1="1.2" y1={sy - 0.8} x2="6.8" y2={sy} stroke={frenchTealDark} strokeWidth="0.9" />
          ))}
        </g>

        {/* Wrought Iron Filigree Balcony (Garde-corps en fer forgé) */}
        <rect x={wx - 13} y={-height + 34} width="26" height="13" fill="none" stroke={ink} strokeWidth="1.2" />
        <circle cx={wx - 7} cy={-height + 40.5} r="3" fill="none" stroke={ink} strokeWidth="0.8" />
        <circle cx={wx + 7} cy={-height + 40.5} r="3" fill="none" stroke={ink} strokeWidth="0.8" />
        <circle cx={wx} cy={-height + 40.5} r="3" fill="none" stroke={ink} strokeWidth="0.8" />
      </g>
    ))}

    {/* Ground Floor Central Arched Carriage Portico */}
    <g>
      <rect x="-16" y="-50" width="32" height="50" fill="#1b2420" stroke={ink} strokeWidth="1" />
      <path d="M-16 -34 A16 16 0 0 1 16 -34 L16 0 L-16 0 Z" fill="#24302a" />
      {/* Molded Arch Surround with Keystone */}
      <path d="M-18 -34 A18 18 0 0 1 18 -34 L18 0 L-18 0 Z" fill="none" stroke={cream} strokeWidth="3" />
      <rect x="-3" y="-53.5" width="6" height="5.5" fill={cream} stroke={ink} strokeWidth="0.8" />
      {/* Double Doors with Panels */}
      <rect x="-14" y="-32" width="13" height="32" fill={shutters} stroke={ink} strokeWidth="0.8" />
      <rect x="1" y="-32" width="13" height="32" fill={shutters} stroke={ink} strokeWidth="0.8" />
      {/* Fanlight transom */}
      <path d="M-13 -34 A13 13 0 0 1 13 -34 Z" fill="#ffe082" opacity="0.6" stroke={ink} strokeWidth="0.8" />
      <line x1="0" y1="-34" x2="0" y2="-47" stroke={ink} strokeWidth="0.9" />
      <line x1="0" y1="-34" x2="-9" y2="-43" stroke={ink} strokeWidth="0.9" />
      <line x1="0" y1="-34" x2="9" y2="-43" stroke={ink} strokeWidth="0.9" />
      {/* Brass Doorknobs */}
      <circle cx="-2" cy="-15" r="1.5" fill="#ffd700" stroke={ink} strokeWidth="0.5" />
      <circle cx="2" cy="-15" r="1.5" fill="#ffd700" stroke={ink} strokeWidth="0.5" />
    </g>

    {/* Ground Floor Flanking Windows with Flowerboxes */}
    {[-44, 44].map((gx) => (
      <g key={`g-win-${gx}`}>
        <rect x={gx - 10} y="-45" width="20" height="30" fill="#1b2420" stroke={ink} strokeWidth="0.9" />
        <rect x={gx - 12} y="-47" width="24" height="34" rx="1.5" fill="none" stroke={cream} strokeWidth="2" />
        {/* Shutters */}
        <rect x={gx - 17} y="-45" width="7" height="30" rx="1" fill={shutters} stroke={ink} strokeWidth="0.8" />
        <rect x={gx + 10} y="-45" width="7" height="30" rx="1" fill={shutters} stroke={ink} strokeWidth="0.8" />
        {/* Window box with blossoming bougainvillea */}
        <rect x={gx - 14} y="-17" width="28" height="6.5" rx="1" fill={cream} stroke={ink} strokeWidth="0.8" />
        <circle cx={gx - 9} cy="-18" r="3.2" fill="#e01662" />
        <circle cx={gx - 4} cy="-19" r="3.5" fill="#ff4081" />
        <circle cx={gx + 3} cy="-18" r="3.2" fill="#e01662" />
        <circle cx={gx + 8} cy="-19" r="3" fill="#ff4081" />
        <circle cx={gx} cy="-16" r="2.2" fill="#1e6f42" />
      </g>
    ))}

    {/* Cascading Magenta Bougainvillea Vine spilling over the parapet with individual leaves and petals */}
    <g transform={`translate(${width / 2 - 22} ${-height - 18})`}>
      <path d="M 0 0 Q 16 20 10 40 Q 5 54 14 70" fill="none" stroke="#245432" strokeWidth="2.2" strokeLinecap="round" />
      {/* Detailed Botanical Flower Clusters */}
      {[
        { x: -3, y: 5, r: 6, c: '#e01662' },
        { x: 7, y: 14, r: 7.5, c: '#c2185b' },
        { x: 15, y: 23, r: 7, c: '#e01662' },
        { x: 9, y: 34, r: 6.5, c: '#f06292' },
        { x: 13, y: 46, r: 6, c: '#c2185b' },
        { x: 6, y: 56, r: 5.5, c: '#e01662' },
        { x: 14, y: 68, r: 4.8, c: '#f06292' },
      ].map((b, bi) => (
        <g key={bi}>
          <circle cx={b.x} cy={b.y} r={b.r} fill={b.c} stroke={ink} strokeWidth="0.6" />
          <circle cx={b.x - 1} cy={b.y - 1} r={b.r * 0.45} fill="#ff80ab" />
        </g>
      ))}
      {/* Individual Leaves */}
      {[
        { x: 1, y: 20, rot: -25 },
        { x: 18, y: 36, rot: 35 },
        { x: 4, y: 48, rot: -20 },
        { x: 16, y: 60, rot: 30 },
      ].map((lf, li) => (
        <path
          key={li}
          d={`M ${lf.x} ${lf.y} C ${lf.x + 6} ${lf.y - 4} ${lf.x + 8} ${lf.y + 4} ${lf.x} ${lf.y + 6} C ${lf.x - 4} ${lf.y + 4} ${lf.x - 4} ${lf.y - 2} ${lf.x} ${lf.y} Z`}
          fill="#2e7d32"
          stroke={ink}
          strokeWidth="0.6"
          transform={`rotate(${lf.rot} ${lf.x} ${lf.y})`}
        />
      ))}
    </g>
  </g>
)

/* =========================================================================
   4. Aayi Mandapam (Bharathi Park Greco-Roman Pavilion)
   Features stepped plinth, 4 fluted Ionic columns, pediment relief, and urn finial.
   ========================================================================= */
export const Pavilion = () => (
  <g>
    {/* Ground shadow */}
    <ellipse cx="0" cy="0" rx="46" ry="4" fill="rgba(20, 25, 30, 0.2)" />

    {/* Stepped Plinth Courses */}
    <rect x="-42" y="-7" width="84" height="7" fill="#e8e2d5" stroke={ink} strokeWidth="1.1" />
    <rect x="-38" y="-14" width="76" height="7" fill="#fffcf2" stroke={ink} strokeWidth="1" />

    {/* 4 Fluted Classical Columns */}
    {[-28, -9, 9, 28].map((px) => (
      <g key={`col-${px}`}>
        <rect x={px - 4} y="-16" width="8" height="2" fill="#fffcf2" stroke={ink} strokeWidth="0.7" />
        <rect x={px - 3} y="-72" width="6" height="56" fill="#fffcf2" stroke={ink} strokeWidth="1" />
        {/* Fluting lines */}
        <line x1={px - 1} y1="-70" x2={px - 1} y2="-18" stroke="#d5c7ad" strokeWidth="0.8" />
        <line x1={px + 1} y1="-70" x2={px + 1} y2="-18" stroke="#d5c7ad" strokeWidth="0.8" />
        {/* Ionic Capital */}
        <rect x={px - 4.5} y="-75" width="9" height="3" fill="#fffcf2" stroke={ink} strokeWidth="0.8" />
        <ellipse cx={px - 3.5} cy="-74" rx="2" ry="1.2" fill="#d5c7ad" />
        <ellipse cx={px + 3.5} cy="-74" rx="2" ry="1.2" fill="#d5c7ad" />
      </g>
    ))}

    {/* Central Archway */}
    <path d="M-12 -54 A12 12 0 0 1 12 -54 L12 -14 L-12 -14 Z" fill="#24302a" stroke={ink} strokeWidth="1" />

    {/* Classical Entablature & Pediment */}
    <rect x="-38" y="-81" width="76" height="6" fill="#fffcf2" stroke={ink} strokeWidth="1.1" />
    <path d="M-40 -81 L0 -105 L40 -81 Z" fill="#fffcf2" stroke={ink} strokeWidth="1.3" />
    {/* Pediment Relief Carving */}
    <circle cx="0" cy="-91" r="4.5" fill="#e8e2d5" stroke={ink} strokeWidth="0.8" />

    {/* Neoclassical Domed Urn Finial */}
    <ellipse cx="0" cy="-108" rx="4.5" ry="3.5" fill="#ffd700" stroke={ink} strokeWidth="0.8" />
    <line x1="0" y1="-105" x2="0" y2="-114" stroke={ink} strokeWidth="1.4" />
  </g>
)

/* =========================================================================
   5. Royal Coconut Palm (Detailed Botanical Model)
   Features curved trunk with natural bark rings, coconut cluster, and
   arching fronds with delicate individual pinnate leaflets.
   ========================================================================= */
export const Palm = ({ h = 135, lean = 8 }) => {
  const topY = -h
  const midX = lean * 0.65
  const topX = lean
  return (
    <g>
      {/* Ground shadow */}
      <ellipse cx="0" cy="0" rx="16" ry="3.5" fill="rgba(20, 25, 30, 0.2)" />

      {/* Textured Curved Trunk */}
      <path
        d={`M -5 0 Q ${midX - 3.5} ${topY * 0.5} ${topX - 2.8} ${topY} L ${topX + 2.8} ${topY} Q ${midX + 4.5} ${topY * 0.5} 5 0 Z`}
        fill="#5a3d24"
        stroke={ink}
        strokeWidth="1.1"
      />
      {/* Bark Ring Segments */}
      {[0.12, 0.24, 0.36, 0.48, 0.6, 0.72, 0.84].map((pct, i) => (
        <ellipse
          key={i}
          cx={midX * pct}
          cy={topY * pct}
          rx={4.8 - pct * 1.8}
          ry="1.4"
          fill="#3c2412"
          stroke={ink}
          strokeWidth="0.5"
        />
      ))}

      {/* Cluster of Coconuts at the Crown */}
      <circle cx={topX - 4.5} cy={topY + 4} r="4.5" fill="#362211" stroke={ink} strokeWidth="0.7" />
      <circle cx={topX + 3.5} cy={topY + 5} r="4.5" fill="#4a301a" stroke={ink} strokeWidth="0.7" />
      <circle cx={topX} cy={topY + 2.5} r="4.2" fill="#5c3818" stroke={ink} strokeWidth="0.7" />

      {/* Fronds with Individual Botanical Leaflets */}
      <g transform={`translate(${topX} ${topY})`}>
        {/* Back Fronds */}
        {[
          { angle: -145, len: 54, bend: -22, col: leafDark },
          { angle: -35, len: 54, bend: 22, col: leafDark },
          { angle: -90, len: 58, bend: 0, col: leaf },
        ].map((f, idx) => (
          <g key={`b-${idx}`} transform={`rotate(${f.angle})`}>
            {/* Main Rachis (Frond Stem) */}
            <path
              d={`M 0 0 Q ${f.bend * 0.6} ${-f.len * 0.5} ${f.bend} ${-f.len}`}
              fill="none"
              stroke={ink}
              strokeWidth="1.4"
            />
            {/* Individual Leaflets */}
            {[-10, -18, -26, -34, -42, -50].map((dist, k) => {
              const stemX = f.bend * (dist / -f.len)
              return (
                <g key={k}>
                  {/* Left leaflet */}
                  <line x1={stemX} y1={dist} x2={stemX - 11} y2={dist + 7} stroke={f.col} strokeWidth="2.2" strokeLinecap="round" />
                  <line x1={stemX} y1={dist} x2={stemX - 11} y2={dist + 7} stroke={ink} strokeWidth="0.6" strokeLinecap="round" />
                  {/* Right leaflet */}
                  <line x1={stemX} y1={dist} x2={stemX + 11} y2={dist + 7} stroke={f.col} strokeWidth="2.2" strokeLinecap="round" />
                  <line x1={stemX} y1={dist} x2={stemX + 11} y2={dist + 7} stroke={ink} strokeWidth="0.6" strokeLinecap="round" />
                </g>
              )
            })}
          </g>
        ))}

        {/* Front Sunlit Fronds */}
        {[
          { angle: -170, len: 60, bend: -26, col: leaf },
          { angle: -115, len: 56, bend: -15, col: leafLight },
          { angle: -65, len: 56, bend: 15, col: leafLight },
          { angle: -10, len: 60, bend: 26, col: leaf },
        ].map((f, idx) => (
          <g key={`f-${idx}`} transform={`rotate(${f.angle})`}>
            {/* Main Rachis */}
            <path
              d={`M 0 0 Q ${f.bend * 0.6} ${-f.len * 0.5} ${f.bend} ${-f.len}`}
              fill="none"
              stroke={ink}
              strokeWidth="1.5"
            />
            {/* Individual Leaflets */}
            {[-10, -18, -26, -34, -42, -50, -56].map((dist, k) => {
              const stemX = f.bend * (dist / -f.len)
              return (
                <g key={k}>
                  {/* Left leaflet */}
                  <line x1={stemX} y1={dist} x2={stemX - 13} y2={dist + 8} stroke={f.col} strokeWidth="2.4" strokeLinecap="round" />
                  <line x1={stemX} y1={dist} x2={stemX - 13} y2={dist + 8} stroke={ink} strokeWidth="0.6" strokeLinecap="round" />
                  {/* Right leaflet */}
                  <line x1={stemX} y1={dist} x2={stemX + 13} y2={dist + 8} stroke={f.col} strokeWidth="2.4" strokeLinecap="round" />
                  <line x1={stemX} y1={dist} x2={stemX + 13} y2={dist + 8} stroke={ink} strokeWidth="0.6" strokeLinecap="round" />
                </g>
              )
            })}
          </g>
        ))}

        {/* Tender Crown Shoot */}
        <circle cx="0" cy="0" r="3.5" fill="#76d275" stroke={ink} strokeWidth="0.7" />
      </g>
    </g>
  )
}

/* =========================================================================
   7. Traditional Catamaran Sailboat on the Azure Horizon
   ========================================================================= */
export const Boat = () => (
  <g>
    {/* Wooden Hull with crisp outline */}
    <path d="M-30 0 L30 0 L22 14 L-22 14 Z" fill="#ffffff" stroke={ink} strokeWidth="1.3" />
    <path d="M-26 4 L26 4 L24 9 L-24 9 Z" fill="#ffd54f" stroke={ink} strokeWidth="0.7" />
    {/* Dual Canvas Sails with Seam Detail */}
    <path d="M-2 -6 L-2 -58 L28 -6 Z" fill="#fffdf7" stroke={ink} strokeWidth="1.2" />
    <line x1="8" y1="-22" x2="8" y2="-6" stroke="#e0d6c3" strokeWidth="0.8" />
    <line x1="18" y1="-12" x2="18" y2="-6" stroke="#e0d6c3" strokeWidth="0.8" />
    <path d="M-4 -6 L-4 -48 L-22 -6 Z" fill="#ffe082" stroke={ink} strokeWidth="1.1" />
    <line x1="-12" y1="-18" x2="-12" y2="-6" stroke="#d5c7ad" strokeWidth="0.8" />
    {/* Central Mast */}
    <rect x="-3" y="-60" width="2.5" height="60" fill="#2d2d2b" stroke={ink} strokeWidth="0.6" />
  </g>
)

/* =========================================================================
   Backward Compatibility Exports for Tile.jsx
   ========================================================================= */
export const Villa = ({ wall = cream, door = teal }) => (
  <FrenchMansion wall={wall} shutters={door} />
)

export const Church = () => (
  <g>
    <rect x="-42" y="-108" width="84" height="100" fill={rosePink} stroke={ink} strokeWidth="1.2" />
    <rect x="-36" y="-168" width="18" height="60" fill={rosePink} stroke={ink} strokeWidth="1" />
    <rect x="18" y="-168" width="18" height="60" fill={rosePink} stroke={ink} strokeWidth="1" />
    <path d="M-22 -108 L0 -138 L22 -108 Z" fill="#fff" stroke={ink} strokeWidth="1.2" />
    <circle cx="0" cy="-84" r="14" fill="#1b5e20" stroke={ink} strokeWidth="1.2" />
    <path d="M-14 -42 A14 14 0 0 1 14 -42 L14 0 L-14 0 Z" fill="#1c2420" stroke={ink} strokeWidth="1.2" />
  </g>
)

export const Shopfront = ({ wall = pink, stripe = terracotta, bloom = '#e0106f' }) => (
  <g>
    <rect x="-46" y="-78" width="92" height="78" fill={wall} stroke={ink} strokeWidth="1.2" />
    <path d="M-50 -78 L0 -96 L50 -78 Z" fill={stripe} stroke={ink} strokeWidth="1.2" />
    <rect x="-24" y="-48" width="48" height="48" rx="4" fill={ink} />
    <circle cx="0" cy="-68" r="8" fill={bloom} />
  </g>
)
