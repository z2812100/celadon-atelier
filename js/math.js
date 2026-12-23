// Compact 3D Math, Matrix Transforms & True 3D Asymmetric Ray-Surface Intersection v5.0
window.CA = window.CA || {};

CA.Math = (() => {
  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function mat4Identity() {
    const m = new Float32Array(16);
    m[0] = m[5] = m[10] = m[15] = 1;
    return m;
  }

  function mat4Perspective(fovy, aspect, near, far) {
    const f = 1.0 / Math.tan(fovy * 0.5);
    const nf = 1 / (near - far);
    const m = new Float32Array(16);
    m[0] = f / aspect;
    m[5] = f;
    m[10] = (far + near) * nf;
    m[11] = -1;
    m[14] = 2 * far * near * nf;
    return m;
  }

  function mat4LookAt(eye, target, up) {
    let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
    let len = Math.hypot(zx, zy, zz) || 1;
    zx /= len; zy /= len; zz /= len;

    let xx = up[1] * zz - up[2] * zy;
    let xy = up[2] * zx - up[0] * zz;
    let xz = up[0] * zy - up[1] * zx;
    len = Math.hypot(xx, xy, xz) || 1;
    xx /= len; xy /= len; xz /= len;

    const yx = zy * xz - zz * xy;
    const yy = zz * xx - zx * xz;
    const yz = zx * xy - zy * xx;

    const m = new Float32Array(16);
    m[0] = xx; m[1] = yx; m[2] = zx; m[3] = 0;
    m[4] = xy; m[5] = yy; m[6] = zy; m[7] = 0;
    m[8] = xz; m[9] = yz; m[10] = zz; m[11] = 0;
    m[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
    m[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
    m[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
    m[15] = 1;
    return m;
  }

  function mat4Multiply(a, b) {
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
      out[c * 4 + 0] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
      out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
      out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    return out;
  }

  function mat4RotateX(angle) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const m = mat4Identity();
    m[5] = c; m[6] = s;
    m[9] = -s; m[10] = c;
    return m;
  }

  function mat4RotateY(angle) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const m = mat4Identity();
    m[0] = c; m[2] = -s;
    m[8] = s; m[10] = c;
    return m;
  }

  function mat4RotateZ(angle) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const m = mat4Identity();
    m[0] = c; m[1] = s;
    m[4] = -s; m[5] = c;
    return m;
  }

  function mat4Translate(x, y, z) {
    const m = mat4Identity();
    m[12] = x; m[13] = y; m[14] = z;
    return m;
  }

  function mat4Scale(sx, sy, sz) {
    const m = mat4Identity();
    m[0] = sx; m[5] = sy; m[10] = sz;
    return m;
  }

  function mat4TransformPoint(m, p) {
    const x = p[0], y = p[1], z = p[2];
    const w = m[3] * x + m[7] * y + m[11] * z + m[15] || 1;
    return [
      (m[0] * x + m[4] * y + m[8] * z + m[12]) / w,
      (m[1] * x + m[5] * y + m[9] * z + m[13]) / w,
      (m[2] * x + m[6] * y + m[10] * z + m[14]) / w,
    ];
  }

  function mat4TransformDir(m, d) {
    const x = d[0], y = d[1], z = d[2];
    return [
      m[0] * x + m[4] * y + m[8] * z,
      m[1] * x + m[5] * y + m[9] * z,
      m[2] * x + m[6] * y + m[10] * z,
    ];
  }

  function mat4Invert(a) {
    const out = new Float32Array(16);
    const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
    const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
    const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
    const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

    const b00 = a00 * a11 - a01 * a10;
    const b01 = a00 * a12 - a02 * a10;
    const b02 = a00 * a13 - a03 * a10;
    const b03 = a01 * a12 - a02 * a11;
    const b04 = a01 * a13 - a03 * a11;
    const b05 = a02 * a13 - a03 * a12;
    const b06 = a20 * a31 - a21 * a30;
    const b07 = a20 * a32 - a22 * a30;
    const b08 = a20 * a33 - a23 * a30;
    const b09 = a21 * a32 - a22 * a31;
    const b10 = a21 * a33 - a23 * a31;
    const b11 = a22 * a33 - a23 * a32;

    let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    if (!det) return null;
    det = 1.0 / det;

    out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
    out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
    out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
    out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
    out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
    out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
    out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
    out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
    out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
    out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
    out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
    out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
    out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
    out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
    out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
    out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
    return out;
  }

  function unprojectRay(ndcX, ndcY, invVP, eye) {
    function transform(x, y, z) {
      const w = invVP[3] * x + invVP[7] * y + invVP[11] * z + invVP[15];
      return [
        (invVP[0] * x + invVP[4] * y + invVP[8] * z + invVP[12]) / w,
        (invVP[1] * x + invVP[5] * y + invVP[9] * z + invVP[13]) / w,
        (invVP[2] * x + invVP[6] * y + invVP[10] * z + invVP[14]) / w,
      ];
    }
    const farPt = transform(ndcX, ndcY, 1.0);
    let dx = farPt[0] - eye[0];
    let dy = farPt[1] - eye[1];
    let dz = farPt[2] - eye[2];
    const len = Math.hypot(dx, dy, dz) || 1;
    return {
      origin: [eye[0], eye[1], eye[2]],
      dir: [dx / len, dy / len, dz / len],
    };
  }

  function intersectSphere(ray, center, radius) {
    const ocx = ray.origin[0] - center[0];
    const ocy = ray.origin[1] - center[1];
    const ocz = ray.origin[2] - center[2];
    const b = ocx * ray.dir[0] + ocy * ray.dir[1] + ocz * ray.dir[2];
    const c = ocx * ocx + ocy * ocy + ocz * ocz - radius * radius;
    const disc = b * b - c;
    if (disc < 0) return null;
    const t = -b - Math.sqrt(disc);
    if (t < 0.05) return null;
    return {
      t,
      point: [
        ray.origin[0] + ray.dir[0] * t,
        ray.origin[1] + ray.dir[1] * t,
        ray.origin[2] + ray.dir[2] * t,
      ],
    };
  }

  // Intersect ray with full 3D vessel (including asymmetric surface deformations!)
  function intersectVessel(ray, vessel, wheelAngle, offsetX = 0, offsetZ = 0) {
    const H = vessel.height;
    const yOff = vessel.getBaseYOffset ? vessel.getBaseYOffset() : 0;
    const maxR = vessel.getMaxRadius() + 0.30;
    const ox = ray.origin[0] - offsetX, oy = ray.origin[1] - yOff, oz = ray.origin[2] - offsetZ;
    const dx = ray.dir[0], dy = ray.dir[1], dz = ray.dir[2];
    const ca = Math.cos(wheelAngle), sa = Math.sin(wheelAngle);

    const a = dx * dx + dz * dz;
    const b = 2 * (ox * dx + oz * dz);
    const c = ox * ox + oz * oz - maxR * maxR;
    const disc = b * b - 4 * a * c;
    if (a < 1e-8 || disc < 0) return null;

    const sq = Math.sqrt(disc);
    let t0 = Math.max(0.05, (-b - sq) / (2 * a));
    let t1 = (-b + sq) / (2 * a);
    if (t1 < t0) return null;

    const sampleR = (px, py, pz) => {
      const vNorm = clamp(py / H, 0, 1);
      if (vessel.sampleSurfaceRadius) {
        const lx = px * ca - pz * sa;
        const lz = px * sa + pz * ca;
        let th = Math.atan2(lz, lx);
        if (th < 0) th += Math.PI * 2;
        return vessel.sampleSurfaceRadius(th / (Math.PI * 2), vNorm);
      }
      return vessel.sampleRadius(vNorm);
    };

    const steps = 54;
    const dt = (t1 - t0) / steps;
    let prevT = t0;
    let prevF = 1e9;

    for (let i = 0; i <= steps; i++) {
      const t = t0 + i * dt;
      const py = oy + dy * t;
      if (py >= -0.02 && py <= H + 0.02) {
        const px = ox + dx * t;
        const pz = oz + dz * t;
        const f = Math.hypot(px, pz) - sampleR(px, py, pz);
        if (f <= 0) {
          let lo = i === 0 ? t : prevT;
          let hi = t;
          if (prevF > 0 && i > 0) {
            for (let k = 0; k < 8; k++) {
              const mid = 0.5 * (lo + hi);
              const mx = ox + dx * mid, my = oy + dy * mid, mz = oz + dz * mid;
              if (Math.hypot(mx, mz) - sampleR(mx, my, mz) > 0) lo = mid;
              else hi = mid;
            }
          }
          const hitT = hi;
          const hx = ox + dx * hitT;
          const hy = clamp(oy + dy * hitT, 0, H);
          const hz = oz + dz * hitT;
          const lx = hx * ca - hz * sa;
          const lz = hx * sa + hz * ca;
          let theta = Math.atan2(lz, lx);
          if (theta < 0) theta += Math.PI * 2;
          const u = theta / (Math.PI * 2);
          const v = clamp(hy / H, 0, 1);
          return {
            t: hitT,
            point: [hx + offsetX, hy + yOff, hz + offsetZ],
            u,
            v,
            radius: Math.hypot(hx, hz),
          };
        }
        prevF = f;
        prevT = t;
      } else {
        prevF = 1e9;
        prevT = t;
      }
    }
    return null;
  }

  function intersectSculptPlane(ray, eye) {
    let nx = eye[0], nz = eye[2];
    const len = Math.hypot(nx, nz) || 1;
    nx /= len; nz /= len;
    const denom = ray.dir[0] * nx + ray.dir[2] * nz;
    if (Math.abs(denom) < 1e-5) return null;
    const t = -(ray.origin[0] * nx + ray.origin[2] * nz) / denom;
    if (t < 0.05) return null;
    const hx = ray.origin[0] + ray.dir[0] * t;
    const hy = ray.origin[1] + ray.dir[1] * t;
    const hz = ray.origin[2] + ray.dir[2] * t;
    const rx = -nz, rz = nx;
    const signedX = hx * rx + hz * rz;
    return { point: [hx, hy, hz], y: hy, radial: Math.abs(signedX), side: signedX >= 0 ? 1 : -1 };
  }

  return {
    clamp,
    lerp,
    smoothstep,
    mat4Identity,
    mat4Perspective,
    mat4LookAt,
    mat4Multiply,
    mat4RotateX,
    mat4RotateY,
    mat4RotateZ,
    mat4Translate,
    mat4Scale,
    mat4TransformPoint,
    mat4TransformDir,
    mat4Invert,
    unprojectRay,
    intersectSphere,
    intersectVessel,
    intersectSculptPlane,
  };
})();
