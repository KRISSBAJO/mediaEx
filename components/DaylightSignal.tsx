'use client'

import { useEffect, useRef } from 'react'
import * as THREE from 'three'

const STRANDS = 72
const STEPS = 150
const SPAN = 18
const PACKETS = 26

/**
 * A ribbon of copper strands on a daylight canvas. The twist travels along the ribbon, far strands fade into the
 * paper so it reads as depth, small packets ride the strands like files in transit, and the ribbon leans a little
 * toward the pointer. It draws itself in from the left the first time it is seen. With reduced motion it is one
 * still frame.
 */
export default function DaylightSignal() {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = canvas.current
    if (!el) return
    let renderer: THREE.WebGLRenderer
    try { renderer = new THREE.WebGLRenderer({ canvas: el, alpha: true, antialias: true }) }
    catch { return }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    const scene = new THREE.Scene()
    const camera = new THREE.OrthographicCamera(-4, 4, 2.5, -2.5, .1, 30)
    camera.position.z = 10
    const ribbon = new THREE.Group()
    const paper = new THREE.Color('#f8ead8')
    const palette = ['#914219', '#e8752e', '#edac76', '#477878'].map(color => new THREE.Color(color))
    const spark = [new THREE.Color('#f2490d'), new THREE.Color('#2f6f70')]
    const material = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: .9 })

    // where a strand sits at distance x along the ribbon, at time t: [y, z]
    const at = [0, 0]
    function place(x: number, offset: number, t: number) {
      const phase = x * .8 + offset * .55 - t * .5
      const width = 1.05 + .32 * Math.cos(x * .64 + t * .18)
      at[0] = .78 * Math.sin(x * .72 - t * .28) + offset * width * Math.cos(phase)
      at[1] = offset * width * Math.sin(phase)
    }
    // far strands are mixed toward the paper colour
    function shade(target: Float32Array, index: number, base: THREE.Color, z: number) {
      const near = .5 + .5 * Math.min(1, Math.max(0, .5 + z / 2.2))
      target[index] = paper.r + (base.r - paper.r) * near
      target[index + 1] = paper.g + (base.g - paper.g) * near
      target[index + 2] = paper.b + (base.b - paper.b) * near
    }

    const strands = Array.from({ length: STRANDS }, (_, strand) => {
      const geometry = new THREE.BufferGeometry()
      const positions = new Float32Array((STEPS + 1) * 3)
      const colors = new Float32Array((STEPS + 1) * 3)
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
      ribbon.add(new THREE.Line(geometry, material))
      return { geometry, positions, colors, offset: (strand / (STRANDS - 1) - .5) * 2, base: palette[strand < 14 ? 3 : strand % 3] }
    })

    // packets: soft dots that travel along a strand
    const dot = document.createElement('canvas')
    dot.width = dot.height = 64
    const pen = dot.getContext('2d')
    if (pen) {
      const glow = pen.createRadialGradient(32, 32, 0, 32, 32, 32)
      glow.addColorStop(0, 'rgba(255,255,255,1)')
      glow.addColorStop(.35, 'rgba(255,255,255,.85)')
      glow.addColorStop(1, 'rgba(255,255,255,0)')
      pen.fillStyle = glow
      pen.fillRect(0, 0, 64, 64)
    }
    const sprite = new THREE.CanvasTexture(dot)
    const packetGeometry = new THREE.BufferGeometry()
    const packetPositions = new Float32Array(PACKETS * 3)
    const packetColors = new Float32Array(PACKETS * 3)
    packetGeometry.setAttribute('position', new THREE.BufferAttribute(packetPositions, 3))
    packetGeometry.setAttribute('color', new THREE.BufferAttribute(packetColors, 3))
    const packetMaterial = new THREE.PointsMaterial({ size: 9, map: sprite, vertexColors: true, transparent: true, depthTest: false, sizeAttenuation: false })
    const packets = Array.from({ length: PACKETS }, (_, index) => ({
      // spread evenly, then scattered, so the first frame is already balanced
      start: (index / PACKETS + ((index * 7919) % 13) / 130) % 1,
      offset: (((index * 37) % PACKETS) / (PACKETS - 1) - .5) * 1.9,
      speed: .028 + ((index * 53) % 11) / 11 * .03,
      base: spark[index % 5 === 0 ? 1 : 0],
    }))
    ribbon.add(new THREE.Points(packetGeometry, packetMaterial))
    ribbon.rotation.z = .12
    scene.add(ribbon)

    const still = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0, elapsed = 0, previous = 0, visible = false
    let leanX = 0, leanY = 0, aimX = 0, aimY = 0

    function draw(now: number) {
      frame = 0
      const moving = !still.matches
      if (previous && moving) elapsed += Math.min(now - previous, 64) / 1000
      previous = now
      const t = moving ? elapsed : 0
      // the ribbon draws itself in from the left over the first moments
      const reveal = moving ? 1 - Math.pow(1 - Math.min(1, elapsed / 1.7), 3) : 1
      for (const { geometry, positions, colors, offset, base } of strands) {
        for (let step = 0; step <= STEPS; step++) {
          const x = (step / STEPS - .5) * SPAN
          place(x, offset, t)
          positions[step * 3] = x
          positions[step * 3 + 1] = at[0]
          positions[step * 3 + 2] = at[1]
          shade(colors, step * 3, base, at[1])
        }
        geometry.attributes.position.needsUpdate = true
        geometry.attributes.color.needsUpdate = true
        geometry.setDrawRange(0, Math.ceil((STEPS + 1) * Math.min(1, Math.max(0, reveal * 1.3 - Math.abs(offset) * .3))))
      }
      packets.forEach((packet, index) => {
        const x = (((packet.start + t * packet.speed) % 1) - .5) * SPAN
        place(x, packet.offset, t)
        packetPositions[index * 3] = x
        packetPositions[index * 3 + 1] = at[0]
        packetPositions[index * 3 + 2] = at[1]
        shade(packetColors, index * 3, packet.base, at[1] + 1.1)
      })
      packetGeometry.attributes.position.needsUpdate = true
      packetGeometry.attributes.color.needsUpdate = true
      packetMaterial.opacity = reveal
      leanX += (aimX - leanX) * .06
      leanY += (aimY - leanY) * .06
      ribbon.rotation.x = .33 + Math.sin(t * .2) * .2 + leanY * .16
      ribbon.rotation.y = leanX * .14
      renderer.render(scene, camera)
      if (visible && moving) frame = requestAnimationFrame(draw)
    }
    function refresh() {
      cancelAnimationFrame(frame)
      previous = 0
      if (visible) draw(performance.now())
    }
    function lean(event: PointerEvent) {
      const box = el!.getBoundingClientRect()
      if (!box.width || !box.height) return
      aimX = Math.max(-1, Math.min(1, ((event.clientX - box.left) / box.width - .5) * 2))
      aimY = Math.max(-1, Math.min(1, ((event.clientY - box.top) / box.height - .5) * 2))
    }
    const resize = new ResizeObserver(() => {
      const { width, height } = el.getBoundingClientRect()
      if (!width || !height) return
      camera.right = 2.5 * width / height
      camera.left = -camera.right
      camera.updateProjectionMatrix()
      renderer.setSize(width, height, false)
      refresh()
    })
    const visibility = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; refresh() })
    resize.observe(el)
    visibility.observe(el)
    still.addEventListener('change', refresh)
    window.addEventListener('pointermove', lean, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      visibility.disconnect()
      resize.disconnect()
      still.removeEventListener('change', refresh)
      window.removeEventListener('pointermove', lean)
      strands.forEach(({ geometry }) => geometry.dispose())
      packetGeometry.dispose()
      packetMaterial.dispose()
      sprite.dispose()
      material.dispose()
      renderer.dispose()
    }
  }, [])
  return <canvas ref={canvas} aria-hidden="true" />
}
