import { MathUtils, Vector3, type PerspectiveCamera } from 'three';

export interface Pose { target: Vector3; dist: number; yaw: number; pitch: number }

export const poseFrom = (position: Vector3, target: Vector3): Pose => {
  const d = position.clone().sub(target), dist = d.length();
  return { target: target.clone(), dist, yaw: Math.atan2(d.x, d.z), pitch: Math.asin(MathUtils.clamp(d.y / dist, -1, 1)) };
};
const nearest = (from: number, to: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));
const ease = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);

/** Holds the camera shot. Flights are eased curves around the subject, never straight lines through buildings. */
export class Rig {
  readonly pose: Pose;
  private from?: Pose; private to?: Pose; private t = 0; private length = 1; private arc = 0;
  constructor(private camera: PerspectiveCamera, home: Pose) { this.pose = { ...home, target: home.target.clone() }; this.apply(); }

  get flying(): boolean { return !!this.to; }

  fly(to: Pose, seconds?: number) {
    this.from = { ...this.pose, target: this.pose.target.clone() };
    this.to = { ...to, target: to.target.clone(), yaw: nearest(this.pose.yaw, to.yaw) };
    const far = this.from.target.distanceTo(to.target) + Math.abs(this.from.dist - to.dist) * 0.7;
    this.length = seconds ?? MathUtils.clamp(0.9 + far / 95, 1, 2.8); this.t = 0;
    this.arc = Math.max(0, this.from.target.distanceTo(to.target) - 40) * 0.32; // rise a little on long trips
  }
  stop() { this.from = this.to = undefined; }

  /** Eases toward a moving shot, for following an attack. */
  chase(want: Pose, dt: number, speed = 2) {
    this.stop(); const k = 1 - Math.exp(-dt * speed), p = this.pose;
    p.target.lerp(want.target, k); p.dist += (want.dist - p.dist) * k; p.yaw += (nearest(p.yaw, want.yaw) - p.yaw) * k; p.pitch += (want.pitch - p.pitch) * k;
    this.apply();
  }

  /** Returns true on the frame a flight lands. */
  update(dt: number): boolean {
    if (!this.from || !this.to) return false;
    this.t = Math.min(1, this.t + dt / this.length);
    const k = ease(this.t), a = this.from, b = this.to, p = this.pose;
    p.target.lerpVectors(a.target, b.target, k); p.dist = a.dist + (b.dist - a.dist) * k + Math.sin(k * Math.PI) * this.arc;
    p.yaw = a.yaw + (b.yaw - a.yaw) * k; p.pitch = a.pitch + (b.pitch - a.pitch) * k;
    this.apply();
    if (this.t < 1) return false;
    this.stop(); return true;
  }

  apply() {
    const { target: t, dist, yaw, pitch } = this.pose, c = Math.cos(pitch);
    this.camera.position.set(t.x + Math.sin(yaw) * c * dist, t.y + Math.sin(pitch) * dist, t.z + Math.cos(yaw) * c * dist);
    this.camera.lookAt(t);
  }
}
