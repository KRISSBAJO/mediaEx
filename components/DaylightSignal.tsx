'use client'

import { useEffect, useRef } from 'react'
import * as THREE from 'three'

/** Parallel copper strands twist into a travelling signal on a daylight canvas. */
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
    const palette = ['#914219', '#e8752e', '#edac76', '#477878']
    const materials = palette.map(color => new THREE.LineBasicMaterial({ color, transparent: true, opacity: .86 }))
    for (let strand = 0; strand < 68; strand++) {
      const offset = (strand / 67 - .5) * 2
      const points: THREE.Vector3[] = []
      for (let step = 0; step <= 180; step++) {
        const x = (step / 180 - .5) * 18
        const phase = x * .8 + offset * .55
        const width = 1.05 + .32 * Math.cos(x * .64)
        points.push(new THREE.Vector3(x, .78 * Math.sin(x * .72) + offset * width * Math.cos(phase), offset * width * Math.sin(phase)))
      }
      const geometry = new THREE.BufferGeometry().setFromPoints(points)
      ribbon.add(new THREE.Line(geometry, materials[strand < 13 ? 3 : strand % 3]))
    }
    ribbon.rotation.z = .12
    scene.add(ribbon)
    const clock = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0, elapsed = 0, previous = 0, visible = false
    function draw(now: number) {
      frame = 0
      if (previous && !clock.matches) elapsed += Math.min(now - previous, 64) / 1000
      previous = now
      ribbon.rotation.x = .33 + Math.sin(elapsed * .24) * .34
      renderer.render(scene, camera)
      if (visible && !clock.matches) frame = requestAnimationFrame(draw)
    }
    function refresh() {
      cancelAnimationFrame(frame)
      previous = 0
      if (visible) draw(performance.now())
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
    clock.addEventListener('change', refresh)
    return () => {
      cancelAnimationFrame(frame)
      visibility.disconnect()
      resize.disconnect()
      clock.removeEventListener('change', refresh)
      ribbon.children.forEach(line => (line as THREE.Line).geometry.dispose())
      materials.forEach(material => material.dispose())
      renderer.dispose()
    }
  }, [])
  return <canvas ref={canvas} aria-hidden="true" />
}
