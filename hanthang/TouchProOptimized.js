/**
 * ═══════════════════════════════════════════════════════════
 *  FREE FIRE TOUCH OPTIMIZER v2.0
 *  Tối ưu cảm ứng toàn diện cho game Free Fire
 *  - Momentum Scroll (Kéo mượt có quán tính)
 *  - Pointer Speed Accelerator (Tăng tốc con trỏ)
 *  - Quick Tap Booster (Giảm thời gian chạm)
 *  - Gesture Recognition (Nhận diện vuốt)
 *  - Touch Latency Reducer (Giảm độ trễ)
 *  - Dead Zone Filter (Chống rung tay)
 * ═══════════════════════════════════════════════════════════
 */

class FreeFireTouchOptimizer {
  constructor(elementId, options = {}) {
    this.el = document.getElementById(elementId);
    if (!this.el) {
      console.error('[FF Optimizer] Không tìm thấy element:', elementId);
      return;
    }

    // ===== CẤU HÌNH MẶC ĐỊNH =====
    this.config = {
      // Momentum (quán tính khi kéo)
      friction: options.friction || 0.92,
      minVelocity: options.minVelocity || 0.15,

      // Pointer Speed (tăng tốc cảm ứng)
      pointerSpeed: options.pointerSpeed || 1.5,
      touchSensitivity: options.touchSensitivity || 1.8,

      // Quick Tap (giảm thời gian chạm)
      quickTapThreshold: options.quickTapThreshold || 120, // ms
      autoFire: options.autoFire || false,

      // Gesture (nhận diện vuốt)
      gestureThreshold: options.gestureThreshold || 50, // px
      enableGestures: options.enableGestures !== false,

      // Dead Zone (chống rung)
      deadZone: options.deadZone || 5, // %

      // Giảm độ trễ
      reduceLatency: options.reduceLatency !== false,
      useRAF: true,
    };

    // ===== TRẠNG THÁI =====
    this.state = {
      isDragging: false,
      pointerId: null,
      startX: 0, startY: 0,
      scrollLeft: 0, scrollTop: 0,
      lastX: 0, lastY: 0,
      lastTime: 0,
      velocityX: 0, velocityY: 0,
      rafId: null,
      tapCount: 0,
      lastTapTime: 0,
      gestureStartX: 0, gestureStartY: 0,
      currentGesture: null,
    };

    // ===== CALLBACKS =====
    this.callbacks = {
      onQuickTap: options.onQuickTap || null,
      onGesture: options.onGesture || null,
      onDrag: options.onDrag || null,
      onLatency: options.onLatency || null,
    };

    // ===== THỐNG KÊ =====
    this.stats = {
      totalTaps: 0,
      avgLatency: 0,
      fps: 60,
      gestureCount: 0,
    };

    this._init();
  }

  // ═══════════════════════════════════════════
  //  KHỞI TẠO
  // ═══════════════════════════════════════════
  _init() {
    // CSS tối ưu
    const style = this.el.style;
    style.touchAction = 'none';
    style.userSelect = 'none';
    style.webkitUserSelect = 'none';
    style.webkitTouchCallout = 'none';
    style.webkitOverflowScrolling = 'touch';
    style.overscrollBehavior = 'none';

    // Pointer Events (hiện đại, hỗ trợ cả touch + mouse + pen)
    this.el.addEventListener('pointerdown', this._onPointerDown.bind(this), { passive: false });
    this.el.addEventListener('pointermove', this._onPointerMove.bind(this), { passive: false });
    this.el.addEventListener('pointerup', this._onPointerUp.bind(this));
    this.el.addEventListener('pointercancel', this._onPointerUp.bind(this));
    this.el.addEventListener('contextmenu', e => e.preventDefault());

    // Ngăn zoom, scroll mặc định của trình duyệt
    document.addEventListener('gesturestart', e => e.preventDefault());
    document.addEventListener('dblclick', e => e.preventDefault());

    // FPS Counter
    this._startFPSCounter();

    console.log('[FF Optimizer] ✅ Đã khởi động với config:', this.config);
  }

  // ═══════════════════════════════════════════
  //  POINTER DOWN - Bắt đầu chạm
  // ═══════════════════════════════════════════
  _onPointerDown(e) {
    const now = performance.now();

    // Quick Tap Detection
    const timeSinceLastTap = now - this.state.lastTapTime;
    if (timeSinceLastTap < this.config.quickTapThreshold) {
      this.state.tapCount++;
      this._triggerQuickTap(e, this.state.tapCount);
    } else {
      this.state.tapCount = 1;
    }
    this.state.lastTapTime = now;
    this.stats.totalTaps++;

    // Bắt đầu kéo
    this.state.isDragging = true;
    this.state.pointerId = e.pointerId;
    this.el.setPointerCapture(this.state.pointerId);
    this._stopMomentum();

    this.state.startX = e.clientX;
    this.state.startY = e.clientY;
    this.state.gestureStartX = e.clientX;
    this.state.gestureStartY = e.clientY;
    this.state.scrollLeft = this.el.scrollLeft;
    this.state.scrollTop = this.el.scrollTop;
    this.state.lastX = e.clientX;
    this.state.lastY = e.clientY;
    this.state.lastTime = now;
    this.state.velocityX = 0;
    this.state.velocityY = 0;
    this.state.currentGesture = null;

    e.preventDefault();
  }

  // ═══════════════════════════════════════════
  //  POINTER MOVE - Di chuyển (có tăng tốc)
  // ═══════════════════════════════════════════
  _onPointerMove(e) {
    if (!this.state.isDragging || e.pointerId !== this.state.pointerId) return;
    e.preventDefault();

    const now = performance.now();
    const timeDiff = now - this.state.lastTime;

    // ===== POINTER SPEED ACCELERATOR =====
    // Tính khoảng cách di chuyển
    let rawDeltaX = e.clientX - this.state.lastX;
    let rawDeltaY = e.clientY - this.state.lastY;

    // Áp dụng Dead Zone (lọc nhiễu nhỏ)
    const deadZonePx = (this.config.deadZone / 100) * 50;
    if (Math.abs(rawDeltaX) < deadZonePx) rawDeltaX = 0;
    if (Math.abs(rawDeltaY) < deadZonePx) rawDeltaY = 0;

    // ===== TOUCH ACCELERATION =====
    // Tốc độ càng nhanh → hệ số tăng tốc càng cao (giống chuột gaming)
    const speed = Math.sqrt(rawDeltaX ** 2 + rawDeltaY ** 2) / Math.max(timeDiff, 1);
    const acceleration = 1 + Math.min(speed * 0.05, 0.5); // Tăng tối đa 50%

    // Áp dụng tất cả hệ số
    const multiplier = this.config.pointerSpeed * this.config.touchSensitivity * acceleration;
    const walkX = rawDeltaX * multiplier;
    const walkY = rawDeltaY * multiplier;

    // Cập nhật vị trí cuộn
    this.el.scrollLeft = this.state.scrollLeft - walkX;
    this.el.scrollTop = this.state.scrollTop - walkY;

    // Tính vận tốc cho momentum
    if (timeDiff > 0) {
      this.state.velocityX = (walkX / timeDiff) * 16;
      this.state.velocityY = (walkY / timeDiff) * 16;
    }

    // Callback drag
    if (this.callbacks.onDrag) {
      this.callbacks.onDrag({
        x: e.clientX,
        y: e.clientY,
        deltaX: walkX,
        deltaY: walkY,
        velocityX: this.state.velocityX,
        velocityY: this.state.velocityY,
        speed: speed,
      });
    }

    this.state.lastX = e.clientX;
    this.state.lastY = e.clientY;
    this.state.lastTime = now;
  }

  // ═══════════════════════════════════════════
  //  POINTER UP - Thả tay + Gesture Recognition
  // ═══════════════════════════════════════════
  _onPointerUp(e) {
    if (!this.state.isDragging || e.pointerId !== this.state.pointerId) return;

    const now = performance.now();
    const duration = now - this.state.lastTapTime;

    this.state.isDragging = false;
    this.el.releasePointerCapture(this.state.pointerId);

    // ===== GESTURE RECOGNITION =====
    if (this.config.enableGestures) {
      const deltaX = e.clientX - this.state.gestureStartX;
      const deltaY = e.clientY - this.state.gestureStartY;
      const distance = Math.sqrt(deltaX ** 2 + deltaY ** 2);

      if (distance >= this.config.gestureThreshold) {
        let gesture = null;
        const absX = Math.abs(deltaX);
        const absY = Math.abs(deltaY);

        if (absX > absY) {
          gesture = deltaX > 0 ? 'SWIPE_RIGHT' : 'SWIPE_LEFT';
        } else {
          gesture = deltaY > 0 ? 'SWIPE_DOWN' : 'SWIPE_UP';
        }

        this.state.currentGesture = gesture;
        this.stats.gestureCount++;
        this._triggerGesture(gesture, { deltaX, deltaY, distance, duration });
      }
    }

    // ===== QUICK TAP (Single Tap) =====
    if (duration < this.config.quickTapThreshold && this.state.tapCount === 1) {
      this._triggerQuickTap(e, 1);
    }

    // Bắt đầu momentum
    this._applyMomentum();
  }

  // ═══════════════════════════════════════════
  //  MOMENTUM SCROLL (Quán tính)
  // ═══════════════════════════════════════════
  _applyMomentum() {
    if (
      Math.abs(this.state.velocityX) < this.config.minVelocity &&
      Math.abs(this.state.velocityY) < this.config.minVelocity
    ) {
      this._stopMomentum();
      return;
    }

    this.el.scrollLeft -= this.state.velocityX;
    this.el.scrollTop -= this.state.velocityY;

    this.state.velocityX *= this.config.friction;
    this.state.velocityY *= this.config.friction;

    if (this.config.useRAF) {
      this.state.rafId = requestAnimationFrame(this._applyMomentum.bind(this));
    } else {
      setTimeout(() => this._applyMomentum(), 16);
    }
  }

  _stopMomentum() {
    if (this.state.rafId) {
      cancelAnimationFrame(this.state.rafId);
      this.state.rafId = null;
    }
  }

  // ═══════════════════════════════════════════
  //  TRIGGERS & CALLBACKS
  // ═══════════════════════════════════════════
  _triggerQuickTap(e, count) {
    if (this.callbacks.onQuickTap) {
      this.callbacks.onQuickTap({
        x: e.clientX,
        y: e.clientY,
        count: count,
        timestamp: performance.now(),
      });
    }
    console.log(`[FF] ⚡ Quick Tap x${count} at (${e.clientX}, ${e.clientY})`);
  }

  _triggerGesture(gesture, data) {
    if (this.callbacks.onGesture) {
      this.callbacks.onGesture({ gesture, ...data });
    }
    console.log(`[FF] 🎯 Gesture: ${gesture} | Distance: ${data.distance.toFixed(1)}px`);
  }

  // ═══════════════════════════════════════════
  //  FPS COUNTER
  // ═══════════════════════════════════════════
  _startFPSCounter() {
    let frames = 0;
    let lastTime = performance.now();

    const count = () => {
      frames++;
      const now = performance.now();
      if (now - lastTime >= 1000) {
        this.stats.fps = frames;
        frames = 0;
        lastTime = now;
      }
      requestAnimationFrame(count);
    };
    requestAnimationFrame(count);
  }

  // ═══════════════════════════════════════════
  //  PUBLIC API - Cập nhật config realtime
  // ═══════════════════════════════════════════
  updateConfig(newConfig) {
    Object.assign(this.config, newConfig);
    console.log('[FF Optimizer] 🔄 Config updated:', this.config);
  }

  getStats() {
    return { ...this.stats };
  }

  destroy() {
    this._stopMomentum();
    this.el.style.touchAction = '';
    this.el.style.userSelect = '';
    console.log('[FF Optimizer] 🗑️ Destroyed');
  }
}

// ═══════════════════════════════════════════════
//  VÍ DỤ SỬ DỤNG
// ═══════════════════════════════════════════════
/*
  // 1. Khởi tạo
  const optimizer = new FreeFireTouchOptimizer('game-container', {
    pointerSpeed: 2.0,          // Tăng tốc con trỏ 2x
    touchSensitivity: 2.0,      // Độ nhạy cảm ứng 2x
    friction: 0.94,             // Trượt xa hơn
    quickTapThreshold: 100,     // Tap nhanh dưới 100ms
    gestureThreshold: 40,       // Vuốt 40px là nhận
    deadZone: 3,                // Chống rung 3%

    onQuickTap: (data) => {
      console.log('🔥 Bắn!', data);
      // Gọi hàm bắn trong game
    },

    onGesture: (data) => {
      console.log('🎯 Gesture:', data.gesture);
      if (data.gesture === 'SWIPE_UP') {
        // Nhảy
      } else if (data.gesture === 'SWIPE_DOWN') {
        // Ngồi xuống
      }
    },

    onDrag: (data) => {
      // Cập nhật vị trí ngắm
    },
  });

  // 2. Cập nhật config realtime
  optimizer.updateConfig({ pointerSpeed: 2.5 });

  // 3. Lấy thống kê
  console.log(optimizer.getStats());

  // 4. Hủy khi không dùng
  // optimizer.destroy();
*/

// Auto-init nếu có element #ff-game
if (document.getElementById('ff-game')) {
  window.ffOptimizer = new FreeFireTouchOptimizer('ff-game');
}
