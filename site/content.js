// All site content lives here. Edit this file to update the text on every page.
// Blog posts live in site/blog/posts/ (see README.md for how to write one).
window.PORTFOLIO = {
  name: "Ignatius",
  handle: "itsigni",
  greeting: "Heyyya, I'm",
  heroBadge: "a.k.a. itsigni",
  role: "Presales & Solutions Engineer", // the day job: the hero says "By day, I'm a …"
  // The hero's big line. Each passion's `word` below is underlined in that passion's colour
  // and links to its record in the B-sides.
  headline: "I make music, films & designs, create content and train.",
  tagline:
    "This is my corner of the internet: the music, films and designs I make, the content I create and the training in between.",
  metaDescription:
    "Ignatius from Chennai, India: music producer, ad film maker, designer and content creator who trains in calisthenics and the gym.",
  location: "Chennai, India",
  city: "Chennai", // the postage stamp and the "My base" card
  region: "Tamil Nadu, India",
  timezone: "Asia/Kolkata", // IANA zone for the live clock
  timezoneLabel: "IST",
  available: true,
  availability: "Taking requests: collabs, gigs & new roles",
  email: "hello@itsigni.com",

  // The live address of the site, used in share links and the sitemap.
  // It must match the custom domain in GitHub (Settings -> Pages); change both together.
  siteUrl: "https://itsigni.com",

  photo: "assets/me.jpg",

  // A short silent film that plays inside the hero portrait. It starts and ends on the photo
  // and spins through each passion. `scenes` gives the second at which each passion (its place
  // in `passions` below, from 0) takes over, so its word and bubble light up with it; -1 is the photo.
  heroFilm: {
    src: "assets/clips/hero-film.mp4",
    scenes: [
      { passion: 0, at: 2.2 }, // concert grand piano: front, three-quarter and the crowd
      { passion: 1, at: 9.9 }, // directing an ad film: "Action!", the monitor, the camera
      { passion: 2, at: 18.6 }, // painting, then sketching, as Leonardo da Vinci
      { passion: 3, at: 25.9 }, // vlogging in Paris, with a drone shot over the Seine
      { passion: 4, at: 33.7 }, // pull-ups, a pistol squat and a handstand at sunset
      { passion: 5, at: 45.6 }, // dumbbell curls in the gym
      { passion: -1, at: 50.0 }, // spinning back into the photo
    ],
  },

  // "Let's talk" buttons open this link. Until it's set they open the contact page.
  calendlyUrl: "", // e.g. "https://calendly.com/itsigni/30min"

  // Contact form. Messages go to formEndpoint, the site's own mail route (worker/ in this repo): it
  // emails each one to hello@itsigni.com from no-reply@itsigni.com and sends the visitor a thank-you.
  // If that route is down, they go through Web3Forms instead (formAccessKey, free, 250 a month; the
  // key is in app.web3forms.com and is safe to publish). With neither, the form opens the visitor's email app.
  formEndpoint: "/api/contact",
  formAccessKey: "48b8621b-8989-4f9c-906d-b9bd8609593b",
  contactTopics: ["Just saying hi", "A collaboration", "Music", "An ad film or video", "Design", "Content", "Something else"],

  // "The B-sides": everything beyond the day job. Each one gets a generated album cover,
  // a chat bubble in the hero, a line in the liner notes and, if its `word` appears in the
  // headline, a coloured underline there.
  // art: music, film, design, content, calisthenics or gym. Optional: cover (an image
  // path, e.g. "assets/b-sides/music.jpg") and link (Spotify, YouTube, Instagram…).
  passions: [
    {
      title: "Music Producer",
      tagline: "Beats, mixes and sound design",
      story: "I make beats, mix tracks and design sounds, building each track from the first loop to the final mix.",
      art: "music", word: "music", cover: "", link: "",
    },
    {
      title: "Ad Film Maker",
      tagline: "From concept to the final cut",
      story: "I make ad films: the idea, the script, the shoot and the edit, all the way to the final cut.",
      art: "film", word: "films", cover: "", link: "",
    },
    {
      title: "Designer",
      tagline: "Brands, visuals and layouts",
      story: "I design brands, visuals and layouts, from logos to posts for the feed.",
      art: "design", word: "designs", cover: "", link: "",
    },
    {
      title: "Content Creator",
      tagline: "Stories for the feed",
      story: "I create content and share the stories behind everything else on this page.",
      art: "content", word: "content", cover: "", link: "",
    },
    {
      title: "Calisthenics",
      tagline: "Bodyweight strength and skills",
      story: "Bodyweight strength and skills, trained on the bars and the floor.",
      art: "calisthenics", word: "train", cover: "", link: "",
    },
    {
      title: "Gym",
      tagline: "Strength training",
      story: "Strength training in the gym, alongside the calisthenics.",
      art: "gym", cover: "", link: "",
    },
  ],

  // "Apps I built" on the home page, in this order. To add one, copy a block and change the text.
  // cover: a picture in site/assets/apps/ (8:5, SVG or JPG); without one the card shows the first letter.
  // Leave the list empty to hide the section.
  apps: [
    {
      title: "Life Wheel",
      description: "Tap a few answers, mark eight parts of your life and get one small promise for the year. In Tanglish and English.",
      tags: ["Self-check", "2 minutes"],
      cover: "assets/apps/life-wheel.svg",
      accent: "red",
      url: "https://lifewheel.itsigni.com/?s=portfolio",
    },
    {
      title: "Find Your Ikigai",
      description: "Twelve simple questions that map what you love, what you're good at and the careers that fit you.",
      tags: ["Career", "12 questions"],
      cover: "assets/apps/ikigai.svg",
      accent: "blue",
      url: "https://workwithignatius-prog.github.io/IKIGAI/",
    },
  ],

  // The intro line under the hero. Wrap words in *stars* to colour them.
  statement:
    "Think of this site as a record. The day job is *side A.* Everything I love making is on the *B-side,* so flip it over and hit play.",

  marquee: ["Music production", "Ad films", "Design", "Content", "Calisthenics", "Gym", "Chennai", "itsigni"],

  about: {
    paragraphs: [
      "I'm Ignatius, itsigni online, and I'm based in Chennai, India. By day, I'm a presales and solutions engineer.",
      "The rest of the time, I make things. I produce music: beats, mixes and sound design. I make ad films, from the first concept to the final cut. I design brands, visuals and layouts, and I create content and share the stories behind it.",
      "And I train: calisthenics for bodyweight strength and skills, and the gym for strength.",
      "This site is where all of it lives, along with a blog where I write about whatever I'm into.",
    ],
    facts: [
      { label: "Based in", value: "Chennai, India" },
      { label: "Online as", value: "@itsigni" },
      { label: "Day job", value: "Presales & Solutions Engineer" },
      { label: "Speaks", value: "English & தமிழ்" },
      { label: "Makes", value: "Music & ad films" },
      { label: "Designs", value: "Brands, visuals & layouts" },
      { label: "Creates", value: "Stories for the feed" },
      { label: "Trains", value: "Calisthenics & gym" },
    ],
  },

  // Shown in the hero ("Find me on"), the contact section and the footer.
  // Add Instagram, YouTube, Spotify, Behance… the same way. `footer: false` leaves a link out of the footer.
  socials: [
    { label: "LinkedIn", url: "https://www.linkedin.com/in/itsigni/" },
  ],

  // Greetings cycled on the home page's loading screen.
  greetings: ["Hello", "வணக்கம்", "नमस्ते", "Hola", "Bonjour", "Ciao", "こんにちは"],
};
