// Orthographic view of the verified rows. A partial read never reconstructs
// the hidden rows. The base grid always shows the full file's footprint.
export function landscape(canvas, reset) {
  const ctx = canvas.getContext('2d')
  const home = -.33
  let angle = home, drag, data, row, frame
  function draw() {
    frame = 0
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    const scale = Math.min(devicePixelRatio || 1, 2)
    canvas.width = Math.round(w * scale)
    canvas.height = Math.round(h * scale)
    ctx.scale(scale, scale)
    const c = Math.cos(angle), s = Math.sin(angle)
    const span = Math.min(w * .94, h * 2.57)
    const dx = span / (512 * 1.305)
    const dy = Math.min(span * .3, h * .68) / (512 * 1.305)
    const dz = Math.min(h * .535, span * .39) / 1840
    const px = (x,y) => w/2 + ((x-256)*c - (y-256)*s)*dx
    const py = (x,y) => h*.625 + ((x-256)*s + (y-256)*c)*dy
    ctx.lineWidth = .8
    ctx.strokeStyle = '#395d68'
    ctx.beginPath()
    for (let k=0; k<=512; k+=32) {
      ctx.moveTo(px(k,0),py(k,0)); ctx.lineTo(px(k,512),py(k,512))
      ctx.moveTo(px(0,k),py(0,k)); ctx.lineTo(px(512,k),py(512,k))
    }
    ctx.stroke()
    if (!data) return
    const color = ctx.createLinearGradient(0, py(210,210) - dz*1690, 0, py(160,430))
    color.addColorStop(0,'#fdffcf')
    color.addColorStop(.2,'#bafad3')
    color.addColorStop(.5,'#65e6c3')
    color.addColorStop(.76,'#39adad')
    color.addColorStop(1,'#286579')
    const rows = data.byteLength / 1024
    const stride = rows < 128 ? 1 : rows < 512 ? 2 : 4
    ctx.fillStyle = '#102832'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = color
    ctx.lineWidth = w < 520 ? .9 : 1.2
    for (let j=0; j<rows; j+=stride) {
      const y = row+j
      const line = new Path2D()
      for (let x=0; x<512; x+=2) {
        const z = data.getUint16(2*(j*512+x),true)
        line.lineTo(px(x,y),py(x,y)-z*dz)
      }
      const face = new Path2D(line)
      face.lineTo(px(510,y),py(510,y))
      face.lineTo(px(0,y),py(0,y))
      ctx.fill(face)
      ctx.stroke(line)
    }
  }
  function redraw() {
    if (!frame) frame = requestAnimationFrame(draw)
  }
  function turn(value) {
    angle = Math.max(-.92,Math.min(.92,value))
    redraw()
  }
  canvas.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return
    drag = { id:e.pointerId, x:e.clientX, angle }
    canvas.setPointerCapture(drag.id)
  })
  canvas.addEventListener('pointermove', e => {
    if (drag?.id === e.pointerId) turn(drag.angle + (e.clientX-drag.x)*3/canvas.clientWidth)
  })
  canvas.onlostpointercapture = () => { drag = null }
  canvas.onkeydown = e => {
    if (e.key === 'ArrowLeft') turn(angle-.1)
    else if (e.key === 'ArrowRight') turn(angle+.1)
    else if (e.key === 'Home') turn(home)
    else return
    e.preventDefault()
  }
  reset.onclick = () => turn(home)
  new ResizeObserver(redraw).observe(canvas)
  return (bytes, startRow) => {
    data = bytes && new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    row = startRow
    redraw()
  }
}
