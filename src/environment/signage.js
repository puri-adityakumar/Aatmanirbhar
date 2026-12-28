import { print as printSurface } from "./build.js";

// Use the same spelling of Bengaluru as the location on the scenario cards.
const labels = {
  en: {
    city: "BENGALURU",
    exit: "EXIT",
    plan: "FLOOR PLAN",
    courtyard: "COURTYARD",
    today: "TODAY",
    meeting: "Team sync",
  },
  hi: {
    city: "बेंगलुरु",
    exit: "निकास",
    plan: "मंज़िल का नक्शा",
    courtyard: "आँगन",
    today: "आज",
    meeting: "टीम की बैठक",
  },
  bn: {
    city: "বেঙ্গালুরু",
    exit: "প্রস্থান",
    plan: "তলার নকশা",
    courtyard: "উঠোন",
    today: "আজ",
    meeting: "টিমের মিটিং",
  },
  mr: {
    city: "बेंगळुरू",
    exit: "बाहेर",
    plan: "मजल्याचा नकाशा",
    courtyard: "अंगण",
    today: "आज",
    meeting: "टीमची बैठक",
  },
  gu: {
    city: "બેંગલુરુ",
    exit: "બહાર",
    plan: "માળનો નકશો",
    courtyard: "આંગણું",
    today: "આજે",
    meeting: "ટીમની બેઠક",
  },
  ta: {
    city: "பெங்களூரு",
    exit: "வெளியே",
    plan: "தள வரைபடம்",
    courtyard: "முற்றம்",
    today: "இன்று",
    meeting: "குழுக் கூட்டம்",
  },
  te: {
    city: "బెంగళూరు",
    exit: "బయటకు",
    plan: "అంతస్తు పటం",
    courtyard: "ప్రాంగణం",
    today: "ఈ రోజు",
    meeting: "బృంద సమావేశం",
  },
  kn: {
    city: "ಬೆಂಗಳೂರು",
    exit: "ನಿರ್ಗಮನ",
    plan: "ಮಹಡಿ ನಕ್ಷೆ",
    courtyard: "ಅಂಗಳ",
    today: "ಇಂದು",
    meeting: "ತಂಡದ ಸಭೆ",
  },
  ml: {
    city: "ബെംഗളൂരു",
    exit: "പുറത്തേക്ക്",
    plan: "നിലയുടെ രൂപരേഖ",
    courtyard: "നടുമുറ്റം",
    today: "ഇന്ന്",
    meeting: "ടീം യോഗം",
  },
};

// Shape the entire line, including conjuncts and vowel signs. Fit the actual
// ink bounds so above/below-base marks have the same clearance as capitals.
export function label(c, text, x, y, w, h, size, centered = false, face = "sans-serif") {
  c.save();
  c.font = `700 ${size}px Indic, ${face}`;
  const m = c.measureText(text);
  const width = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
  const height = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  const scale = Math.min(1, w / width, h / height);
  c.translate(centered ? x + (w - width * scale) / 2 : x, y + (h - height * scale) / 2);
  c.scale(scale, scale);
  c.fillText(text, m.actualBoundingBoxLeft, m.actualBoundingBoxAscent);
  c.restore();
}

function deskNote(c, words) {
  c.fillStyle = "#b0dacc";
  c.fillRect(0, 0, 512, 512);
  c.fillStyle = "#284548";
  label(c, words.today, 47, 32, 420, 56, 40);
  c.fillStyle = "#4b7c78";
  c.fillRect(45, 102, 420, 3);
  c.fillStyle = "#203f48";
  c.font = "italic 68px serif";
  c.fillText("10.15", 44, 225);
  label(c, words.meeting, 46, 254, 420, 78, 54, false, "serif");
}

export function createSignage(noteMap) {
  const signs = [];
  let current = "en",
    requested,
    invalidate;

  function attach(map, paint) {
    const c = map.image.getContext("2d");
    function repaint() {
      c.save();
      c.canvas.lang = current;
      c.lang = current;
      paint(c, labels[current]);
      c.restore();
      map.needsUpdate = true;
    }
    signs.push(repaint);
    repaint();
  }

  function display(language) {
    if (language === current) return;
    current = language;
    for (const repaint of signs) repaint();
  }

  function update(language = "en", redraw) {
    invalidate = redraw;
    if (language === requested) return;
    requested = language;
    if (!Object.hasOwn(labels, language)) return display("en");
    // fonts.css assigns one unicode-range per local Indic subset. A sample
    // from just the requested script also lets Hindi and Marathi share it.
    const sample = labels[language].exit;
    const font = "700 32px Indic";
    const fonts = document.fonts;
    if (language === "en" || !fonts || fonts.check(font, sample)) return display(language);
    function ready(next) {
      if (requested !== language || current === next) return;
      display(next);
      invalidate?.(); // A paused or reduced-motion view may have no next frame.
    }
    fonts.load(font, sample).then(
      () => ready(language),
      () => ready("en"),
    );
  }

  // Boot sets <html lang> from stored preferences before constructing the room.
  update(document.documentElement.lang);
  if (noteMap) attach(noteMap, deskNote);
  return {
    update,
    // Paint geometry and paper grain once. Each painter returns just the part
    // that needs to be re-inked on the original texture after a language change.
    print(parent, background, ...dimensions) {
      let paint;
      const mesh = printSurface(
        parent,
        (c, w, h) => {
          paint = background(c, w, h);
        },
        ...dimensions,
      );
      attach(mesh.material.map, paint);
      return mesh;
    },
  };
}
