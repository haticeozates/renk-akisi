import { describe, expect, it } from 'vitest';
import { getPourMotion, getPourStreamGeometry } from './pourAnimation';

describe('getPourStreamGeometry', () => {
  it('places a horizontal stream between matching tube mouths', () => {
    const geometry = getPourStreamGeometry(
      { left: 10, top: 20, width: 320, height: 420 },
      { left: 30, top: 80, width: 80, height: 180 },
      { left: 150, top: 80, width: 80, height: 180 },
    );

    expect(geometry.left).toBe(60);
    expect(geometry.top).toBe(78);
    expect(geometry.width).toBe(120);
    expect(geometry.angleRad).toBe(0);
    expect(geometry.arcHeight).toBeGreaterThan(20);
  });

  it('returns a diagonal stream when the target tube sits lower', () => {
    const geometry = getPourStreamGeometry(
      { left: 0, top: 0, width: 320, height: 420 },
      { left: 20, top: 40, width: 80, height: 180 },
      { left: 140, top: 100, width: 80, height: 180 },
    );

    expect(geometry.width).toBeCloseTo(134.16, 2);
    expect(geometry.angleRad).toBeCloseTo(0.46, 2);
    expect(geometry.arcHeight).toBeGreaterThan(20);
  });
});

describe('getPourMotion', () => {
  const board = { left: 0, top: 0, width: 360, height: 500 };
  const from = { left: 20, top: 200, width: 60, height: 180 };
  const right = { left: 200, top: 200, width: 60, height: 180 };

  it('tilts towards the target and puts the mouth just above it', () => {
    const motion = getPourMotion(board, from, right, 2, 4);
    expect(motion.tiltDeg).toBeGreaterThan(0);
    // Rotated mouth position = centre + rotate((0, -h/2)).
    const theta = (motion.tiltDeg * Math.PI) / 180;
    const centreX = from.left + from.width / 2 + motion.dx;
    const centreY = from.top + from.height / 2 + motion.dy;
    expect(centreX + 90 * Math.sin(theta)).toBeCloseTo(right.left + right.width / 2, 0);
    expect(centreY - 90 * Math.cos(theta)).toBeCloseTo(right.top - 10, 0);
    expect(motion.stream.left).toBe(230);
  });

  it('tilts the other way for a target on the left', () => {
    const motion = getPourMotion(board, right, from, 1, 4);
    expect(motion.tiltDeg).toBeLessThan(0);
    expect(motion.dx).toBeLessThan(0);
  });

  it('runs a longer stream into an emptier target', () => {
    const almostEmpty = getPourMotion(board, from, right, 1, 4);
    const almostFull = getPourMotion(board, from, right, 4, 4);
    expect(almostEmpty.stream.height).toBeGreaterThan(almostFull.stream.height);
    expect(almostFull.stream.height).toBeGreaterThan(0);
  });
});
