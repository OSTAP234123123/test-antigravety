(() => {
  const svg = document.getElementById("character-svg");
  const wrapper = document.getElementById("character-wrapper");
  const pupilLeft = document.getElementById("pupil-left");
  const pupilRight = document.getElementById("pupil-right");
  const faceLayer = document.getElementById("face-layer");
  const backLayer = document.getElementById("head-back-layer");
  const browLeft = document.getElementById("brow-left");
  const browRight = document.getElementById("brow-right");
  const eyelidLeftTop = document.getElementById("eyelid-left-top");
  const eyelidRightTop = document.getElementById("eyelid-right-top");
  const eyelidLeftBottom = document.getElementById("eyelid-left-bottom");
  const eyelidRightBottom = document.getElementById("eyelid-right-bottom");
  const speechBubble = document.getElementById("speech-bubble");
  const statusCaption = document.getElementById("status-caption");
  const dockButtons = document.querySelectorAll(".dock-btn");

  const EYE_CENTERS = {
    left: { x: 136, y: 176 },
    right: { x: 224, y: 176 },
  };
  const MAX_PUPIL_RADIUS = 13.5;

  const PHRASES = {
    cat: ["Мурр~", "Ой, щекотно!", "Вижу твой курсор!", "Погладь ещё!"],
    owl: ["Угу-угу!", "Ничего не укроется", "Хе-хе, привет!", "Зоркий глаз!"],
    ghost: ["Бу! Шучу~", "Привет, человек", "Классный курсор!", "Ой, поймал!"],
  };

  let currentCharacter = "cat";
  let phraseIndex = 0;

  // Pointer coordinates in viewport space
  const pointer = {
    x: window.innerWidth / 2,
    y: window.innerHeight / 2,
    active: false,
    speed: 0,
    lastMoveTime: performance.now(),
  };

  // Smoothed animation state
  const state = {
    leftX: 0,
    leftY: 0,
    rightX: 0,
    rightY: 0,
    faceX: 0,
    faceY: 0,
    faceRot: 0,
    browLift: 0,
    pupilScale: 1,
    blinkProgress: 0, // 0 = open, 1 = closed
    sleepiness: 0, // 0 = awake, 1 = drowsy
  };

  let isBlinking = false;
  let blinkStartTime = 0;
  let happyTimeoutId = null;
  let bubbleTimeoutId = null;

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function lerp(current, target, factor) {
    return current + (target - current) * factor;
  }

  function getEyeTarget(eyeCenter, rect) {
    const scaleX = rect.width / 360;
    const scaleY = rect.height / 360;
    const screenEyeX = rect.left + eyeCenter.x * scaleX;
    const screenEyeY = rect.top + eyeCenter.y * scaleY;

    const dx = pointer.x - screenEyeX;
    const dy = pointer.y - screenEyeY;
    const dist = Math.hypot(dx, dy);

    if (dist < 0.001) {
      return { x: 0, y: 0, dist: 0 };
    }

    // Smooth non-linear falloff so close pointers feel gentle and distant pointers look decisively
    const normalized = Math.tanh(dist / 170);
    const radius = MAX_PUPIL_RADIUS * normalized;

    return {
      x: (dx / dist) * radius,
      y: (dy / dist) * radius,
      dist,
    };
  }

  function triggerBlink() {
    if (isBlinking || wrapper.classList.contains("is-happy")) return;
    isBlinking = true;
    blinkStartTime = performance.now();
  }

  function scheduleNextBlink() {
    const delay = 2600 + Math.random() * 3400;
    window.setTimeout(() => {
      triggerBlink();
      scheduleNextBlink();
    }, delay);
  }

  function showSpeech(text) {
    speechBubble.textContent = text;
    speechBubble.classList.add("is-visible");
    window.clearTimeout(bubbleTimeoutId);
    bubbleTimeoutId = window.setTimeout(() => {
      speechBubble.classList.remove("is-visible");
    }, 1700);
  }

  function celebrateClick() {
    wrapper.classList.remove("is-poked");
    // Trigger CSS reflow for reliable replay
    void wrapper.offsetWidth;
    wrapper.classList.add("is-poked", "is-happy");

    const lines = PHRASES[currentCharacter];
    showSpeech(lines[phraseIndex % lines.length]);
    phraseIndex += 1;

    window.clearTimeout(happyTimeoutId);
    happyTimeoutId = window.setTimeout(() => {
      wrapper.classList.remove("is-happy");
    }, 900);
  }

  function handlePointerMove(clientX, clientY) {
    const now = performance.now();
    const dt = Math.max(now - pointer.lastMoveTime, 8);
    const dist = Math.hypot(clientX - pointer.x, clientY - pointer.y);

    pointer.speed = lerp(pointer.speed, dist / dt, 0.35);
    pointer.x = clientX;
    pointer.y = clientY;
    pointer.active = true;
    pointer.lastMoveTime = now;

    document.documentElement.style.setProperty("--pointer-x", `${clientX}px`);
    document.documentElement.style.setProperty("--pointer-y", `${clientY}px`);
  }

  window.addEventListener("pointermove", (event) => {
    handlePointerMove(event.clientX, event.clientY);
  });

  window.addEventListener("touchmove", (event) => {
    if (event.touches.length > 0) {
      handlePointerMove(event.touches[0].clientX, event.touches[0].clientY);
    }
  }, { passive: true });

  window.addEventListener("pointerdown", (event) => {
    handlePointerMove(event.clientX, event.clientY);
  });

  document.addEventListener("mouseleave", () => {
    pointer.active = false;
  });

  wrapper.addEventListener("click", celebrateClick);
  wrapper.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      celebrateClick();
    }
  });

  dockButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const selected = btn.dataset.select;
      if (!selected || selected === currentCharacter) return;

      currentCharacter = selected;
      document.body.dataset.character = selected;

      dockButtons.forEach((item) => {
        const isCurrent = item === btn;
        item.classList.toggle("is-active", isCurrent);
        item.setAttribute("aria-selected", String(isCurrent));
      });

      triggerBlink();
      wrapper.classList.remove("is-poked");
      void wrapper.offsetWidth;
      wrapper.classList.add("is-poked");

      const labels = {
        cat: "Котик следит за каждым движением",
        owl: "Совёнок внимательно наблюдает за курсором",
        ghost: "Призрак дружелюбно смотрит на твой курсор",
      };
      statusCaption.textContent = labels[selected];
    });
  });

  function updateEyelids(topAmount, bottomAmount) {
    const topHeight = clamp(topAmount, 0, 1) * 44;
    const bottomHeight = clamp(bottomAmount, 0, 1) * 32;

    eyelidLeftTop.setAttribute("height", topHeight.toFixed(1));
    eyelidRightTop.setAttribute("height", topHeight.toFixed(1));

    eyelidLeftBottom.setAttribute("y", (214 - bottomHeight).toFixed(1));
    eyelidLeftBottom.setAttribute("height", bottomHeight.toFixed(1));
    eyelidRightBottom.setAttribute("y", (214 - bottomHeight).toFixed(1));
    eyelidRightBottom.setAttribute("height", bottomHeight.toFixed(1));
  }

  function animate(now) {
    const rect = svg.getBoundingClientRect();
    const idleMs = now - pointer.lastMoveTime;

    // Gentle speed decay
    pointer.speed = lerp(pointer.speed, 0, 0.08);

    // Drowsy effect if cursor hasn't moved for 7+ seconds
    const targetSleepiness = !pointer.active || idleMs > 7000 ? 0.32 : 0;
    state.sleepiness = lerp(state.sleepiness, targetSleepiness, 0.04);

    let targetLeft = { x: 0, y: 0, dist: 300 };
    let targetRight = { x: 0, y: 0, dist: 300 };
    let targetFaceX = 0;
    let targetFaceY = 0;
    let targetFaceRot = 0;

    if (pointer.active && rect.width > 0) {
      targetLeft = getEyeTarget(EYE_CENTERS.left, rect);
      targetRight = getEyeTarget(EYE_CENTERS.right, rect);

      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const relX = clamp((pointer.x - centerX) / (window.innerWidth * 0.45), -1, 1);
      const relY = clamp((pointer.y - centerY) / (window.innerHeight * 0.45), -1, 1);

      targetFaceX = relX * 12;
      targetFaceY = relY * 9;
      targetFaceRot = relX * 4.5;
    }

    // Smooth spring-like interpolation
    state.leftX = lerp(state.leftX, targetLeft.x, 0.19);
    state.leftY = lerp(state.leftY, targetLeft.y, 0.19);
    state.rightX = lerp(state.rightX, targetRight.x, 0.19);
    state.rightY = lerp(state.rightY, targetRight.y, 0.19);
    state.faceX = lerp(state.faceX, targetFaceX, 0.11);
    state.faceY = lerp(state.faceY, targetFaceY, 0.11);
    state.faceRot = lerp(state.faceRot, targetFaceRot, 0.1);

    // Surprised brow lift & slight pupil dilation when cursor moves quickly or very close
    const closeFocus = targetLeft.dist < 130 ? 0.08 : 0;
    const speedSurprise = clamp(pointer.speed * 0.9, 0, 1);
    state.browLift = lerp(state.browLift, -speedSurprise * 6 + state.sleepiness * 5, 0.14);
    state.pupilScale = lerp(state.pupilScale, 1 + closeFocus + speedSurprise * 0.06, 0.15);

    pupilLeft.setAttribute(
      "transform",
      `translate(${state.leftX.toFixed(2)}, ${state.leftY.toFixed(2)}) translate(136, 176) scale(${state.pupilScale.toFixed(3)}) translate(-136, -176)`
    );
    pupilRight.setAttribute(
      "transform",
      `translate(${state.rightX.toFixed(2)}, ${state.rightY.toFixed(2)}) translate(224, 176) scale(${state.pupilScale.toFixed(3)}) translate(-224, -176)`
    );

    faceLayer.setAttribute(
      "transform",
      `translate(${state.faceX.toFixed(2)}, ${state.faceY.toFixed(2)}) rotate(${state.faceRot.toFixed(2)} 180 185)`
    );

    // Subtle counter-parallax on back ears for 3D depth
    backLayer.setAttribute(
      "transform",
      `translate(${(-state.faceX * 0.42).toFixed(2)}, ${(-state.faceY * 0.35).toFixed(2)})`
    );

    browLeft.setAttribute("transform", `translate(0, ${state.browLift.toFixed(2)})`);
    browRight.setAttribute("transform", `translate(0, ${state.browLift.toFixed(2)})`);

    // Blink animation curve (~190ms)
    if (isBlinking) {
      const elapsed = now - blinkStartTime;
      const duration = 190;
      if (elapsed >= duration) {
        isBlinking = false;
        state.blinkProgress = 0;
      } else {
        state.blinkProgress = Math.sin((elapsed / duration) * Math.PI);
      }
    }

    const topLid = Math.max(state.blinkProgress, state.sleepiness);
    const bottomLid = state.blinkProgress * 0.85;
    updateEyelids(topLid, bottomLid);

    window.requestAnimationFrame(animate);
  }

  scheduleNextBlink();
  window.requestAnimationFrame(animate);
})();
