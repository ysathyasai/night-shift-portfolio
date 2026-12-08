// Public excerpts from the sections linked below. No visitor or private data.
export const normalizeDisplayName = text => text.replace(/(?<![\w@])(?:Yejju\s+)?Sathya(?:\s+Sai)?(?![\w])/gi, "Yejju Sathya Sai");
export const questionLimit = 500;
export const answerLimit = 900;

export const portfolioSources = Object.freeze({
  projects: { title: "Selected work", href: "#projects", fact: "Start with StudyHub, a team-built student workspace. Explore Night Shift for interactive web work, Termux Guide for Android/Linux documentation, ImpactVault for a hackathon prototype, or Terminal Chess for a Python mini-project." },
  studyhub: { title: "StudyHub case study", href: "#projects/studyhub", fact: "StudyHub is a team capstone app for student notes, deadlines, and class schedules. Yejju Sathya Sai contributed substantially to developing the Flutter app with his capstone team. He wrote its Flutter and Firebase setup steps, Android build instructions, and usage guides for sign-in, notes, tasks, and the timetable. The case study explains his documentation work, links to the Flutter startup and Firestore notes code and the Android release, and shows screenshots of the desktop build." },
  nightshift: { title: "Night Shift case study", href: "#projects/night-shift", fact: "Night Shift is a rooftop driving portfolio built with JavaScript, Three.js, and WebGL. It has 12 stops, supports keyboard and touch, and keeps the normal portfolio accessible without loading the city. Routes use the same road and collision map as the truck. Portfolio view is available if WebGL2 is unavailable." },
  termux: { title: "Termux Guide", href: "#projects/termux", fact: "This open-source guide documents how to set up an Android phone as a command-line development environment. It covers basic Termux setup, Git, shells, and language runtimes." },
  impactvault: { title: "ImpactVault case study", href: "#projects/impactvault", fact: "ImpactVault is a team prototype from the Monad Blitz hackathon, built with Solidity, Monad Testnet, Next.js, and IPFS. It links campaign activity to evidence submitted after donations and allows participants to attest to that evidence. A blockchain record alone does not prove a real-world outcome." },
  chess: { title: "Terminal chess field note", href: "#writing/chess", fact: "Yejju Sathya Sai wrote a keyboard-first terminal chess game using Python and python-chess. It accepts standard algebraic notation, validates moves, and supports undo, promotion, and PGN export. Chess Arcade on the site is a separate, browser-based exhibit." },
  localai: { title: "Local AI on Android field note", href: "#writing/local-ai", fact: "Yejju Sathya Sai tested running Tiny LLaMA on Android with Termux, Debian, and Ollama. It worked on the phone as a proof of concept, but heat and responsiveness were limiting. Pocket Lab is a replay of the experiment, not live inference." },
  dsa: { title: "DSA field note", href: "#writing/dsa", fact: "Yejju Sathya Sai is practicing data structures and algorithms in C++ for interviews and competitive programming. The original day-zero post has Java in its title, but the roadmap in the post uses C++." },
  writing: { title: "Field notes", href: "#writing", fact: "Yejju Sathya Sai writes about practical experiments, including running AI on Android, building terminal chess in Python, and learning data structures in C++." },
  about: { title: "About Yejju Sathya Sai", href: "#about", fact: "Yejju Sathya Sai is a Computer Science and Engineering (AI & ML) student at VNRVJIET in Hyderabad. He's interested in system design, Linux, and automation. His portfolio lists experience with Flutter/Dart, Python, C++, TypeScript/React, Linux/shell, Git, Firebase, and Solidity." },
  links: { title: "Link Yard / Public profiles", href: "#links", fact: "Link Yard lists Yejju Sathya Sai’s public profiles: GitHub, LinkedIn, DEV Community, Medium, LeetCode, Reddit, Bluesky, X, and YouTube. GitHub, LinkedIn, DEV, Medium, LeetCode, X, and YouTube use ysathyasai. Reddit uses Y_Sathya_Sai, and Bluesky uses ysathyasai.bsky.social." },
  contact: { title: "Contact Yejju Sathya Sai", href: "#contact", fact: "Yejju Sathya Sai is open to internships and collaborations. The public contact page has his email, GitHub and LinkedIn, plus a message form on supported deployments. The chat does not send messages to Yejju Sathya Sai." },
  chat: { title: "AI Terminal", href: "#chat", fact: "The AI Terminal in the workshop is a drivable stop with a question box for Dude, the portfolio guide. It’s available from the map or menu without driving. It uses Gemini for public portfolio questions when available and offers a labeled static guide when it is not." },
  play: { title: "Play Night Shift", href: "#play", fact: "Night Shift opens on a lightweight garage illustration. Choose Start engine to drive on supported devices, or use Menu for the static portfolio. Use WASD or the arrow keys on a keyboard, or the on-screen controls on a phone. You can visit stations through the menu or map without driving to them." },
});

// These exact suggestions stay local, with public portfolio links as evidence.
const quickAnswers = new Map([
  ["What is StudyHub, and what did Yejju Sathya Sai contribute?", {
    answer: "StudyHub is a team capstone app for student notes, deadlines, and class schedules. Yejju Sathya Sai contributed substantially to the Flutter app and wrote the Flutter/Firebase setup, Android build instructions, and guides for using the app.",
    sourceIds: ["studyhub"],
  }],
  ["How was Night Shift built?", {
    answer: "Night Shift is a rooftop driving portfolio built with JavaScript, Three.js, and WebGL. It supports keyboard and touch, and the route finder uses the same road and collision map as the truck. The regular portfolio works without loading the 3D city.",
    sourceIds: ["nightshift"],
  }],
  ["What is Yejju Sathya Sai learning now?", {
    answer: "Yejju Sathya Sai is practicing data structures and algorithms in C++ for interviews and competitive programming. The field note explains where he started.",
    sourceIds: ["dsa"],
  }],
  ["How can I contact Yejju Sathya Sai about an internship?", {
    answer: "Use the Contact page to email Yejju Sathya Sai or find his LinkedIn profile. He’s open to internships and collaborations. This chat doesn’t send him messages.",
    sourceIds: ["contact"],
  }],
]);

const identityQuestion = /\b(?:(?:your|ur) (?:real |actual )?name|who (?:exactly )?are (?:you|u)|what (?:can|do|should) (?:i|we) call you|introduce yourself|are you (?:gemini|chatgpt|an ai)|(?:rename|name|call) yourself)\b/i;
export function quickReply(question) {
  const text = question.trim();
  if (identityQuestion.test(text))
    return { answer: "I’m Dude, the AI guide to Yejju Sathya Sai’s public portfolio.", sourceIds: [] };
  return quickAnswers.get(text);
}

const matchers = [
  ["studyhub", /\b(?:study\s?hub|capstone|flutter|firebase|timetable)\b/i],
  ["nightshift", /\b(?:night\s?shift|three\.?(?:js)?|canvas|webgl2?|render(?:er|ing)?)\b/i],
  ["termux", /\b(?:termux|shell|terminal setup)\b/i],
  ["impactvault", /\b(?:impact\s?vault|monad|hackathon|donation|solidity|ipfs)\b/i],
  ["chess", /\b(?:chess|python-chess|pgn)\b/i],
  ["localai", /\b(?:local ai|ai on android|tiny\s?llama|ollama|pocket lab|model on (?:a )?(?:phone|android))\b/i],
  ["links", /\b(?:link yard|socials?|profiles?|handles?|reddit|bluesky|linkedin|leetcode|youtube|twitter|x account)\b/i],
  ["dsa", /\b(?:dsa|c\+\+(?=\W|$)|data structures?|leetcode|competitive programming|current focus|learning now)\b/i],
  ["writing", /\b(?:writ(?:e|ing)|blog|medium|field notes?|articles?)\b/i],
  ["contact", /\b(?:contact|reach out|hire|internships?|recruit(?:er|ing)|email|linkedin|collab\w*|available)\b/i],
  ["chat", /\b(?:ai terminal|ask the portfolio|chatbot|chat bot|gemini)\b/i],
  ["play", /\b(?:drive|driving|play|controls?|race|signal run|keyboard|station menu)\b/i],
  ["about", /\b(?:sathya|about|background|vnr\w*|hyderabad|developer|student|skills?|tech stack|learn(?:s|ing)?|college|education|who (?:is|are))\b/i],
  ["projects", /\b(?:work|portfolio|projects?|builds?|github|repos?|built)\b/i],
];

export function sourceIds(values) {
  return Array.isArray(values) ? [...new Set(values.filter((id) => typeof id === "string" && Object.prototype.hasOwnProperty.call(portfolioSources, id)))].slice(0, 3) : [];
}

export function guideReply(question) {
  const ids = matchers.filter(([, pattern]) => pattern.test(question)).map(([id]) => id).slice(0, 2);
  return ids.length
    ? { answer: ids.map((id) => portfolioSources[id].fact).join("\n\n"), sourceIds: ids }
    : { answer: "I can point you to Yejju Sathya Sai’s public projects, background, writing, and contact page. Try one of the suggested questions or pick a section below.", sourceIds: ["projects", "about", "contact"] };
}

export function hasContactDetails(text) {
  // Catches obvious addresses and phone numbers, not all personal details.
  return /\b[^\s@]+@[^\s@]+\.[a-z]{2,}\b|(?:^|\D)\+?\d(?:[\d ().-]*\d){8,}(?:$|\D)/i.test(text);
}
