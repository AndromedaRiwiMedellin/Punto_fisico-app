import { useState } from 'react';

// ─── helpers (same logic as virtual-store CheckoutPage) ─────────────────────

function normalizeText(v = '') {
  return String(v).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function isVipZone(zone) {
  return normalizeText(zone?.areaName ?? zone?.name ?? '').includes('vip');
}

function getVipZone(areas = []) {
  return areas.find(a => isVipZone(a))
    ?? [...areas].sort((a, b) => (b.price ?? 0) - (a.price ?? 0))[0]
    ?? null;
}

function getGeneralZone(areas = [], vipZone) {
  return areas.find(a =>
    normalizeText(a.areaName ?? a.name ?? '').includes('general') &&
    String(a.id) !== String(vipZone?.id)
  ) ?? areas.find(a => String(a.id) !== String(vipZone?.id)) ?? vipZone ?? null;
}

function getSeatNumValue(seatNumber) {
  const v = Number(String(seatNumber ?? '').replace(/[^0-9]/g, ''));
  return Number.isFinite(v) ? v : 0;
}

function sortSeats(a, b) {
  const rA = a.rowLabel ?? a.seatNumber ?? '';
  const rB = b.rowLabel ?? b.seatNumber ?? '';
  if (rA !== rB) return rA.localeCompare(rB, 'es', { numeric: true });
  return getSeatNumValue(a.seatNumber) - getSeatNumValue(b.seatNumber);
}

/** Build positioned seats from a single area's seat list — same coordinate
 *  system as the virtual store's buildVenueSeats(). */
function buildPositionedSeats(area, allAreas) {
  const vipZone    = getVipZone(allAreas);
  const generalZone = getGeneralZone(allAreas, vipZone);
  const seats = [...(area.areaSeats ?? [])].sort(sortSeats);

  if (isVipZone(area) || String(area.id) === String(vipZone?.id)) {
    // VIP: curved arc in front of stage
    return seats.slice(0, 200).map((seat, index) => {
      const row     = Math.floor(index / 20);
      const col     = index % 20;
      const side    = col < 10 ? 'left' : 'right';
      const sideCol = side === 'left' ? col : col - 10;
      const curve   = Math.abs(4.5 - sideCol) * (row < 3 ? 3.6 : 1.6);
      const x = side === 'left'
        ? 318 + sideCol * 28 - row * 2
        : 696 + sideCol * 28 + row * 2;
      const y = 220 + row * 34 + curve;
      return { seat, x, y, zoneKind: 'vip', section: 'VIP' };
    });
  }

  // General: left (60), right (60), rear (80)
  const left = seats.slice(0, 60).map((seat, index) => {
    const row = Math.floor(index / 6);
    const col = index % 6;
    return { seat, x: 92 + col * 33 - row * 3, y: 302 + row * 35, zoneKind: 'general', section: 'Left General' };
  });
  const right = seats.slice(60, 120).map((seat, index) => {
    const row = Math.floor(index / 6);
    const col = index % 6;
    return { seat, x: 972 + col * 33 + row * 3, y: 302 + row * 35, zoneKind: 'general', section: 'Right General' };
  });
  const rear = seats.slice(120, 200).map((seat, index) => {
    const row = Math.floor(index / 20);
    const col = index % 20;
    const arc = Math.abs(9.5 - col) * 1.3;
    return { seat, x: 305 + col * 32, y: 618 + row * 34 + arc, zoneKind: 'general', section: 'Rear General' };
  });

  return [...left, ...right, ...rear];
}

// ─── Zone tab selector ──────────────────────────────────────────────────────
function ZoneTab({ area, active, onClick }) {
  const vip = isVipZone(area);
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        flex: '1 1 160px',
        minHeight: '72px',
        display: 'grid',
        gap: '4px',
        border: active
          ? '2px solid #009990'
          : '1px solid #dbe5ef',
        borderRadius: '8px',
        background: active
          ? 'linear-gradient(135deg,rgba(0,153,144,.12),rgba(225,255,187,.26))'
          : '#fff',
        color: '#071426',
        padding: '12px 16px',
        textAlign: 'left',
        cursor: 'pointer',
        boxShadow: active ? '0 14px 34px rgba(0,153,144,.12)' : 'none',
        transition: 'all .18s ease',
      }}
    >
      <strong style={{ fontSize: '.95rem' }}>{area.areaName ?? area.name}</strong>
      <span style={{ color: '#6b7890', fontSize: '.82rem', fontWeight: 800 }}>
        {vip ? 'Frente al escenario' : 'Laterales y fondo'} · ${Number(area.price).toLocaleString()}
      </span>
    </button>
  );
}

// ─── Main component ─────────────────────────────────────────────────────────
export default function SeatMap({ areas, selectedSeats, onSeatToggle }) {
  if (!areas || areas.length === 0) return null;

  const vipZone     = getVipZone(areas);
  const generalZone = getGeneralZone(areas, vipZone);

  // Active zone: default to VIP if exists, else first area
  const [activeAreaId, setActiveAreaId] = useState(String(vipZone?.id ?? areas[0]?.id ?? ''));

  const activeArea = areas.find(a => String(a.id) === activeAreaId) ?? areas[0];
  const positioned = buildPositionedSeats(activeArea, areas);

  // Canvas bounding box
  const xs = positioned.map(p => p.x);
  const ys = positioned.map(p => p.y);
  const minX = xs.length ? Math.min(...xs) - 20 : 0;
  const maxX = xs.length ? Math.max(...xs) + 46 : 1200;
  const minY = ys.length ? Math.min(...ys) - 20 : 0;
  const maxY = ys.length ? Math.max(...ys) + 46 : 760;
  const canvasW = maxX - minX;
  const canvasH = maxY - minY;

  const activeVip = isVipZone(activeArea) || String(activeArea.id) === String(vipZone?.id);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', marginTop: '1rem' }}>

      {/* ── Zone tabs ── */}
      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
        {areas.map(area => (
          <ZoneTab
            key={area.id}
            area={area}
            active={String(area.id) === activeAreaId}
            onClick={() => setActiveAreaId(String(area.id))}
          />
        ))}
      </div>

      {/* ── Seat picker shell ── */}
      <div style={{
        display: 'grid',
        gap: '14px',
        padding: '20px',
        borderRadius: '8px',
        border: '1px solid #dbe5ef',
        background: 'linear-gradient(180deg,rgba(0,26,110,.04),rgba(0,153,144,.05)),#f8fbff',
      }}>

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <span style={{ color: '#009990', fontSize: '.74rem', fontWeight: 900, letterSpacing: '.08em', textTransform: 'uppercase' }}>
              Seat map
            </span>
            <strong style={{ display: 'block', marginTop: '3px', color: '#071426', fontSize: '1.1rem' }}>
              {activeArea?.areaName ?? activeArea?.name}
            </strong>
          </div>
          <small style={{ color: '#6b7890', fontWeight: 800 }}>
            {(activeArea?.areaSeats ?? []).length} seats in zone
          </small>
        </div>

        {/* Stage */}
        <div style={{ display: 'grid', justifyItems: 'center', gap: '8px' }}>
          <div style={{
            width: 'min(520px,86%)',
            minHeight: '42px',
            display: 'grid',
            placeItems: 'center',
            borderRadius: '999px 999px 16px 16px',
            background: 'linear-gradient(135deg,#001A6E,#074799)',
            color: '#fff',
            fontSize: '.74rem',
            fontWeight: 900,
            letterSpacing: '.12em',
            textTransform: 'uppercase',
          }}>STAGE</div>
          <div style={{
            width: 'min(470px,76%)',
            height: '24px',
            borderRadius: '50%',
            background: 'radial-gradient(ellipse,rgba(225,255,187,.5),rgba(0,153,144,.16) 48%,transparent 70%)',
          }} />
        </div>

        {/* Mini zone overview */}
        <div style={{
          width: 'min(720px,100%)',
          justifySelf: 'center',
          display: 'grid',
          gridTemplateColumns: 'minmax(150px,.8fr) 30px minmax(210px,1.25fr)',
          alignItems: 'stretch',
          gap: '10px',
          padding: '12px',
          border: '1px solid rgba(7,71,153,.12)',
          borderRadius: '8px',
          background: 'rgba(255,255,255,.9)',
        }}>
          {/* VIP pill */}
          <button
            type="button"
            onClick={() => vipZone && setActiveAreaId(String(vipZone.id))}
            style={{
              minHeight: '72px',
              display: 'grid',
              gap: '4px',
              alignContent: 'center',
              border: activeVip ? '1px solid #009990' : '1px solid #dbe5ef',
              borderRadius: '8px',
              padding: '10px 12px',
              background: 'linear-gradient(135deg,rgba(225,255,187,.9),rgba(0,153,144,.18))',
              color: '#071426',
              textAlign: 'center',
              cursor: 'pointer',
              boxShadow: activeVip ? '0 14px 34px rgba(0,153,144,.14)' : 'none',
              alignSelf: 'start',
            }}
          >
            <strong style={{ display: 'block', fontSize: '1rem' }}>VIP</strong>
            <span style={{ display: 'block', color: '#6b7890', fontSize: '.74rem', fontWeight: 800 }}>Front of stage</span>
          </button>

          {/* Aisle */}
          <div style={{
            alignSelf: 'stretch',
            position: 'relative',
            display: 'grid',
            placeItems: 'center',
            borderRadius: '999px',
            background: 'repeating-linear-gradient(180deg,rgba(7,71,153,.26) 0 10px,transparent 10px 18px)',
          }}>
            <span style={{ transform: 'rotate(90deg)', color: '#6b7890', fontSize: '.58rem', fontWeight: 900, textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
              Runway
            </span>
          </div>

          {/* General pill */}
          <button
            type="button"
            onClick={() => generalZone && setActiveAreaId(String(generalZone.id))}
            style={{
              minHeight: '104px',
              display: 'grid',
              gap: '4px',
              alignContent: 'center',
              border: !activeVip ? '1px solid #009990' : '1px solid #dbe5ef',
              borderRadius: '8px',
              padding: '10px 12px',
              background: 'linear-gradient(135deg,rgba(7,71,153,.08),rgba(255,255,255,.95))',
              color: '#071426',
              textAlign: 'center',
              cursor: 'pointer',
              boxShadow: !activeVip ? '0 14px 34px rgba(0,153,144,.14)' : 'none',
            }}
          >
            <strong style={{ display: 'block', fontSize: '1rem' }}>General</strong>
            <span style={{ display: 'block', color: '#6b7890', fontSize: '.74rem', fontWeight: 800 }}>Sides & rear</span>
          </button>
        </div>

        {/* Legend */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: '14px', color: '#6b7890', fontSize: '.84rem', fontWeight: 800 }}>
          {[
            { cls: 'available', label: 'Available', bg: '#fff', border: '2px solid #009990' },
            { cls: 'selected',  label: 'Selected',  bg: '#E1FFBB', border: '2px solid #001A6E' },
            { cls: 'sold',      label: 'Unavailable', bg: '#cbd5e1', border: '1px solid #94a3b8' },
          ].map(l => (
            <span key={l.cls} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <i style={{ width: '14px', height: '14px', display: 'inline-block', borderRadius: '4px', background: l.bg, border: l.border }} />
              {l.label}
            </span>
          ))}
        </div>

        {/* Seat canvas */}
        <div style={{
          position: 'relative',
          overflowX: 'auto',
          overflowY: 'auto',
          maxHeight: '520px',
          border: '1px solid rgba(7,71,153,.14)',
          borderRadius: '8px',
          padding: '16px',
          background:
            'linear-gradient(90deg,rgba(7,71,153,.16) 0 1px,transparent 1px calc(100% - 1px),rgba(7,71,153,.16) calc(100% - 1px)),' +
            'linear-gradient(180deg,rgba(0,153,144,.05),rgba(255,255,255,.9) 38%,rgba(7,71,153,.04)),#f3f8fb',
        }}>
          {/* Static venue labels */}
          <div style={{ position: 'relative', width: `${canvasW}px`, height: `${canvasH}px`, minWidth: '320px' }}>

            {activeVip ? (
              <>
                <Label text="Green room" x={0}         y={0}   w={160} bg="rgba(7,71,153,.08)" />
                <Label text="Main stage"  x={canvasW/2 - 100} y={0} w={200} bg="rgba(7,71,153,.12)" />
                <Label text="Screen"     x={0}         y={120} w={100} bg="rgba(244,181,190,.6)" />
                <Label text="Screen"     x={canvasW - 100} y={120} w={100} bg="rgba(244,181,190,.6)" />
              </>
            ) : (
              <>
                <Label text="Left General"  x={0}               y={canvasH / 2 - 40} w={110} bg="rgba(7,71,153,.08)" vertical />
                <Label text="Right General" x={canvasW - 110}   y={canvasH / 2 - 40} w={110} bg="rgba(7,71,153,.08)" vertical />
                <Label text="Rear General"  x={canvasW/2 - 80}  y={canvasH - 28}     w={160} bg="rgba(7,71,153,.08)" />
                <Label text="North entry"   x={canvasW/2 - 50}  y={0}                w={100} bg="rgba(0,153,144,.08)" />
                <Label text="Runway"        x={canvasW/2 - 40}  y={canvasH / 4}      w={80}  bg="rgba(244,181,190,.5)" vertical />
              </>
            )}

            {/* Seats */}
            {positioned.map(({ seat, x, y, zoneKind, section }) => {
              const seatId    = String(seat.id ?? seat.seatNumber);
              const isSold    = seat.status === 'sold' || seat.status === 'reserved';
              const isSelected = selectedSeats.some(
                s => s.areaId === activeArea.id && s.seatNumber === seat.seatNumber
              );
              const seatNum   = String(seat.seatNumber).replace(/^[A-Za-z]+/, '');

              let bg     = '#ffffff';
              let border = 'rgba(7,71,153,.18)';
              let color  = '#074799';

              if (isSold) {
                bg = '#cbd5e1'; border = '#94a3b8'; color = '#64748b';
              } else if (isSelected) {
                bg = '#E1FFBB'; border = '#001A6E'; color = '#001A6E';
              } else if (zoneKind === 'vip') {
                border = 'rgba(0,153,144,.4)';
              }

              return (
                <button
                  key={seatId}
                  type="button"
                  disabled={isSold}
                  title={`${section} · ${seat.seatNumber} · $${Number(activeArea.price).toLocaleString()}`}
                  onClick={() => !isSold && onSeatToggle(activeArea, seat.seatNumber)}
                  style={{
                    position: 'absolute',
                    left: `${x - minX}px`,
                    top:  `${y - minY}px`,
                    width: '26px',
                    minHeight: '32px',
                    display: 'grid',
                    placeItems: 'center',
                    borderRadius: '999px',
                    border: `1px solid ${border}`,
                    background: bg,
                    color,
                    fontSize: '.56rem',
                    fontWeight: 900,
                    cursor: isSold ? 'not-allowed' : 'pointer',
                    transform: isSelected ? 'translateY(-2px) scale(1.12)' : 'none',
                    boxShadow: isSelected
                      ? '0 12px 26px rgba(0,26,110,.18)'
                      : isSold ? 'none' : '0 4px 10px rgba(7,71,153,.08)',
                    transition: 'transform .14s ease, box-shadow .14s ease, background .14s ease',
                    zIndex: isSelected ? 2 : 1,
                  }}
                  onMouseEnter={e => {
                    if (!isSold && !isSelected) {
                      e.currentTarget.style.transform = 'translateY(-2px)';
                      e.currentTarget.style.borderColor = '#009990';
                      e.currentTarget.style.boxShadow = '0 10px 22px rgba(0,153,144,.16)';
                    }
                  }}
                  onMouseLeave={e => {
                    if (!isSold && !isSelected) {
                      e.currentTarget.style.transform = 'none';
                      e.currentTarget.style.borderColor = border;
                      e.currentTarget.style.boxShadow = '0 4px 10px rgba(7,71,153,.08)';
                    }
                  }}
                >
                  {seatNum}
                </button>
              );
            })}

            {positioned.length === 0 && (
              <div style={{
                position: 'absolute', inset: 0,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: '#6b7890', fontWeight: 800,
              }}>
                No seats configured for this zone.
              </div>
            )}
          </div>
        </div>

        {/* Selected seats strip */}
        <div style={{
          minHeight: '44px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '8px',
          padding: '10px 14px',
          border: '1px dashed rgba(7,71,153,.22)',
          borderRadius: '8px',
          background: '#fff',
        }}>
          {selectedSeats.length === 0
            ? <span style={{ color: '#6b7890', fontWeight: 800, fontSize: '.88rem' }}>Select one or more seats from the map.</span>
            : selectedSeats.map(s => (
                <strong key={`${s.areaId}-${s.seatNumber}`} style={{
                  minHeight: '30px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  borderRadius: '999px',
                  background: 'rgba(225,255,187,.65)',
                  color: '#001A6E',
                  padding: '0 10px',
                  fontWeight: 900,
                  fontSize: '.84rem',
                }}>
                  {s.seatNumber}
                </strong>
              ))
          }
        </div>
      </div>
    </div>
  );
}

// Tiny helper for venue labels
function Label({ text, x, y, w, bg, vertical }) {
  return (
    <div style={{
      position: 'absolute',
      left: `${x}px`,
      top: `${y}px`,
      width: `${w}px`,
      padding: '4px 6px',
      borderRadius: '4px',
      background: bg,
      color: 'rgba(7,20,38,.52)',
      fontSize: '.6rem',
      fontWeight: 900,
      textTransform: 'uppercase',
      textAlign: 'center',
      writingMode: vertical ? 'vertical-rl' : 'horizontal-tb',
      whiteSpace: 'nowrap',
      pointerEvents: 'none',
    }}>
      {text}
    </div>
  );
}