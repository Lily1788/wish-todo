'use strict';

const gardenDiggingPlate = new URL('assets/garden-digging-plate.webp', document.currentScript.src);

// Paths and joint positions use the original garden illustration's coordinates.
const gardenRig = {
  plate: {
    box: [498, 686, 88, 97],
    path: 'M576 689 C580 694 581 704 576 715 C575 725 573 730 581 735 L585 742 L564 751 L546 767 Q532 786 510 780 Q495 777 500 759 L509 741 L519 735 Q523 717 534 707 L550 697 Q563 685 576 689 Z'
  },
  sleeve: {
    box: [532, 689, 43, 47],
    path: 'M568 689 Q573 688 574 694 C575 703 571 711 568 717 L559 727 L545 735 Q535 732 533 724 Q535 715 544 708 L553 700 Q561 694 568 689 Z'
  },
  trowel: {
    box: [504, 702, 60, 75],
    path: 'M552 702 C557 702 560 708 557 713 C558 719 561 723 559 730 Q556 737 549 738 L540 746 L546 752 Q544 758 537 765 Q529 773 513 775 Q505 776 506 769 C506 761 511 751 519 743 Q522 742 526 745 L533 736 Q528 731 531 725 Q533 716 539 713 Q545 711 547 705 L552 702 Z'
  },
  cat: {
    box: [136, 596, 90, 68],
    path: 'M140 648 C139 640 144 627 152 619 C162 609 173 603 185 602 C197 601 208 605 218 611 L221 618 C214 620 208 628 207 636 C205 642 207 647 204 651 C197 657 186 660 173 660 C158 659 145 657 140 648 Z'
  }
};

const gardenWaterShape = 'M0 474 Q60 465 109 468 Q182 469 230 481 Q263 489 278 516 Q282 524 284 536 Q276 549 250 559 Q220 570 195 572 Q154 582 115 580 Q87 579 65 573 Q38 567 0 555 Z M0 499 Q29 493 62 495 Q75 500 70 509 Q52 520 0 516 Z M82 496 Q110 491 139 497 Q152 506 142 516 Q123 523 93 516 Q76 511 82 496 Z M28 534 Q54 524 83 532 Q100 538 97 548 Q84 560 54 558 Q33 558 23 545 Z M133 536 Q143 522 155 524 Q165 514 174 523 Q182 518 191 535 L201 540 Q202 550 176 558 Q143 560 134 548 Z';

function gardenSprite(image, imageBox, shape, feather) {
  const [x, y, width, height] = shape.box;
  const surface = document.createElement('canvas');
  const density = 2;
  surface.width = width * density;
  surface.height = height * density;
  const context = surface.getContext('2d');
  context.scale(density, density);
  context.translate(-x, -y);
  context.filter = feather ? 'blur(' + feather * density + 'px)' : 'none';
  context.fill(new Path2D(shape.path));
  context.filter = 'none';
  context.globalCompositeOperation = 'source-in';
  context.drawImage(image, ...imageBox);
  return { surface, x, y, width, height };
}

function drawGardenSprite(context, item) {
  context.drawImage(item.surface, item.x, item.y, item.width, item.height);
}

function createGardenPainter(canvas, photo, diggingPlate) {
  const context = canvas.getContext('2d');
  if (!context) return null;

  const photoBox = [0, 0, photo.naturalWidth, photo.naturalHeight];
  const plate = gardenSprite(diggingPlate, [450, 540, 271, 255], gardenRig.plate, 2.6);
  const sleeve = gardenSprite(photo, photoBox, gardenRig.sleeve, 0.47);
  const trowel = gardenSprite(photo, photoBox, gardenRig.trowel, 0.45);
  const cat = gardenSprite(photo, photoBox, gardenRig.cat, 1.12);
  const water = new Path2D(gardenWaterShape);
  const ripples = [
    { x: 222, y: 521, span: 42, period: 4.8, shift: 0.4 },
    { x: 101, y: 560, span: 42, period: 5.4, shift: 2.6 },
    { x: 193, y: 557, span: 36, period: 5.2, shift: 1.5 }
  ];
  const diggingPoses = [
    { at: 0, shoulder: 0, wrist: 0 },
    { at: 0.75, shoulder: 12, wrist: 4 },
    { at: 1.32, shoulder: -5, wrist: -5 },
    { at: 1.60, shoulder: -8, wrist: -6 },
    { at: 2.17, shoulder: 15, wrist: -1 },
    { at: 2.61, shoulder: 11, wrist: 2 },
    { at: 3.18, shoulder: 0, wrist: 0 },
    { at: 4.75, shoulder: 0, wrist: 0 }
  ];
  const radians = Math.PI / 180;
  let stageWidth;
  let stageHeight;
  let artScale;
  let artLeft;
  let artTop;

  function drawPond(seconds) {
    context.save();
    context.clip(water, 'evenodd');
    context.lineCap = 'round';
    for (const { x, y, span, period, shift } of ripples) {
      for (const delay of [0, 0.58]) {
        const progress = ((seconds + shift + delay) % period) / period;
        const envelope = Math.sin(progress * Math.PI);
        const radius = 7 + span * progress;
        context.beginPath();
        context.ellipse(x + progress * 2, y + progress, radius, radius * 0.24, 0, 0.08, Math.PI * 1.93);
        context.strokeStyle = 'rgba(47, 113, 106, ' + envelope * 0.15 + ')';
        context.lineWidth = 1.5;
        context.stroke();
        context.beginPath();
        context.ellipse(x + progress * 2, y + progress - 0.85, radius, radius * 0.24, 0, 0.1, Math.PI * 1.93);
        context.strokeStyle = 'rgba(224, 250, 220, ' + envelope * 0.56 + ')';
        context.lineWidth = 1.35;
        context.stroke();
      }
    }
    context.restore();
  }

  function drawSleepingCat(seconds) {
    const breath = Math.pow((1 - Math.cos(seconds * Math.PI * 2 / 3.65)) / 2, 1.25);
    context.save();
    context.translate(190, 656);
    context.scale(1 + 0.008 * breath, 1 + 0.076 * breath);
    context.translate(-190, -656);
    drawGardenSprite(context, cat);
    context.restore();
  }

  function drawDigging(seconds) {
    const cycle = seconds % 4.75;
    const next = diggingPoses.findIndex(pose => cycle < pose.at);
    const from = diggingPoses[next - 1];
    const to = diggingPoses[next];
    const fraction = (cycle - from.at) / (to.at - from.at);
    const ease = fraction * fraction * (3 - 2 * fraction);
    const shoulder = from.shoulder + (to.shoulder - from.shoulder) * ease;
    const wrist = from.wrist + (to.wrist - from.wrist) * ease;

    // The main arm pivots at the shoulder. The glove and trowel move with
    // the forearm and pivot separately at the cuff to turn the blade.
    drawGardenSprite(context, plate);
    context.save();
    context.translate(569, 693);
    context.rotate(shoulder * radians);
    context.translate(-569, -693);
    drawGardenSprite(context, sleeve);
    context.translate(551, 713);
    context.rotate(wrist * radians);
    context.translate(-551, -713);
    drawGardenSprite(context, trowel);
    context.restore();

    const scatter = (cycle - 1.83) / 0.75;
    if (scatter <= 0 || scatter >= 1) return;
    context.save();
    context.globalAlpha = Math.sin(scatter * Math.PI) * 0.84;
    for (const [i, color] of ['#654821', '#997444', '#70833d', '#b08b55'].entries()) {
      const x = 522 - scatter * (10 + i * 5) + i * 4;
      const y = 762 - Math.sin(scatter * Math.PI) * (9 + i * 3);
      context.beginPath();
      context.ellipse(x, y, 1.3 + i * 0.2, 0.9, i * 0.6, 0, Math.PI * 2);
      context.fillStyle = color;
      context.fill();
    }
    context.restore();
  }

  return {
    draw(seconds, width, height) {
      if (width !== stageWidth || height !== stageHeight) {
        stageWidth = width;
        stageHeight = height;
        const density = Math.min(window.devicePixelRatio || 1, 1.65, 1020 / height);
        canvas.width = Math.max(2, Math.round(width * density));
        canvas.height = Math.max(2, Math.round(height * density));
        artScale = Math.max(canvas.width / photo.naturalWidth, canvas.height / photo.naturalHeight);
        artLeft = (canvas.width - photo.naturalWidth * artScale) / 2;
        artTop = (canvas.height - photo.naturalHeight * artScale) / 2;
      }
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.setTransform(artScale, 0, 0, artScale, artLeft, artTop);
      drawPond(seconds);
      drawSleepingCat(seconds);
      drawDigging(seconds);
    }
  };
}

function mountGardenMotion(scene) {
  const photo = scene.querySelector('.garden-backdrop');
  const canvas = scene.querySelector('.garden-animation');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (!window.IntersectionObserver || !window.ResizeObserver || !reduced.addEventListener) return () => {};

  let painter;
  let initializing = false;
  let failed = false;
  let disposed = false;
  let visible = true;
  let frame = 0;
  let lastFrame = 0;
  let seconds = 0;
  let width = scene.clientWidth;
  let height = scene.clientHeight;

  function draw(now) {
    if (!lastFrame || now - lastFrame >= 16) {
      if (lastFrame) seconds += Math.min(now - lastFrame, 68) / 1000;
      lastFrame = now;
      painter.draw(seconds, width, height);
      canvas.hidden = false;
    }
    frame = requestAnimationFrame(draw);
  }

  async function initialize() {
    initializing = true;
    try {
      const plate = new Image();
      plate.src = gardenDiggingPlate.href;
      await Promise.all([photo.decode(), plate.decode()]);
      if (disposed) return;
      painter = createGardenPainter(canvas, photo, plate);
      failed = !painter;
    } catch {
      failed = true;
    } finally {
      initializing = false;
    }
    if (!disposed) update();
  }

  function update() {
    const playing = visible && !document.hidden && !reduced.matches && width > 0 && height > 0;
    if (!playing) {
      cancelAnimationFrame(frame);
      frame = lastFrame = 0;
      canvas.hidden = true;
      return;
    }
    if (painter && !frame) frame = requestAnimationFrame(draw);
    if (!painter && !initializing && !failed) initialize();
  }

  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  });
  const resize = new ResizeObserver(([entry]) => {
    ({ width, height } = entry.contentRect);
    update();
  });
  intersection.observe(scene);
  resize.observe(scene);
  document.addEventListener('visibilitychange', update);
  reduced.addEventListener('change', update);
  update();

  return () => {
    disposed = true;
    cancelAnimationFrame(frame);
    intersection.disconnect();
    resize.disconnect();
    document.removeEventListener('visibilitychange', update);
    reduced.removeEventListener('change', update);
  };
}
