// Newsletter archive content. Each issue is a hand-authored TS object
// with a section list — richer than markdown but still trivial to add
// new issues without a CMS. Images live in /public/newsletters/issue-XX/.
//
// Adding a new issue: append to ARCHIVE, drop images under
// /public/newsletters/issue-XX/, and both the index and the [slug]
// route pick it up automatically.

export type Section =
  | { kind: "definition"; pronunciation: string; body: string[] }
  | { kind: "heading"; text: string }
  | {
      kind: "paragraph";
      text: string;
      align?: "left" | "center";
      bold?: boolean;
    }
  | {
      kind: "linkParagraph";
      prefix: string;
      linkText: string;
      linkHref: string;
      suffix?: string;
    }
  | { kind: "divider" }
  | { kind: "socials" }
  | {
      kind: "hero";
      image: { src: string; alt: string };
      headline: string;
      checklist: string[];
      showAppBadges?: boolean;
    }
  | {
      kind: "duo";
      left: { title: string; body: string[] };
      right: { title: string; body: string[] };
    }
  | {
      kind: "prompt";
      question: string;
      followup?: string;
      image?: { src: string; alt: string };
    }
  | {
      kind: "story";
      body: string[];
      attribution: string;
      image?: { src: string; alt: string };
    }
  | {
      kind: "image";
      src: string;
      alt: string;
      width?: "small" | "default" | "wide";
      rounded?: boolean;
      // Optional art-directed mobile crop. When set, shown below the sm
      // breakpoint instead of src — used when the designer provides a
      // tighter mobile re-crop so small-screen content stays readable.
      mobileSrc?: string;
    }
  | { kind: "gallery"; images: { src: string; alt: string }[] }
  | { kind: "steps"; items: string[] }
  | {
      kind: "featureList";
      items: { lead: string; body: string }[];
    }
  | {
      kind: "iconFeatures";
      items: {
        icon: { src: string; alt: string };
        iconWidth?: number;
        title: string;
        body: string;
      }[];
    }
  | { kind: "pullquote"; text: string }
  | { kind: "ctaButton"; label: string; href: string }
  | { kind: "appBadges" }
  | {
      kind: "split";
      image: { src: string; alt: string };
      imageSide: "left" | "right";
      body: string[];
      imageWidth?: "sm" | "md";
    }
  | {
      kind: "opportunitiesHero";
      image: { src: string; alt: string };
      title: string;
      items: { blurb: string; label: string; href: string }[];
    }
  | { kind: "opportunities"; items: { label: string; href: string; blurb: string }[] };

export type Issue = {
  slug: string;
  number: number;
  date: string;
  dateISO: string;
  title: string;
  teaser: string;
  cover: string;
  sections: Section[];
};

const FEEDBACK_FORM =
  "https://docs.google.com/forms/d/e/1FAIpQLSchmjcxstt5a9PP8LYnhJi9ta3InShjJ2bivtldOGyTz7w7Kg/viewform";
const FOCUS_GROUP_FORM =
  "https://docs.google.com/forms/d/e/1FAIpQLSctqG7XLnLGri7RE2IXtHl_HV-bHCnpG0GTycwlh1BVxLhiJQ/viewform?usp=header";
const VIRTUAL_DEMO_FORM =
  "https://docs.google.com/forms/d/e/1FAIpQLScv8Tc97lebW5_u_mKjd27BSB23xmpdBTx2bDx4KtNXcFqSQg/viewform?usp=dialog";

const opportunities = (): Section => ({
  kind: "opportunities",
  items: [
    {
      label: "Feedback",
      href: FEEDBACK_FORM,
      blurb: "To provide feedback for the Epoch Lag app, click below!",
    },
    {
      label: "Focus Group",
      href: FOCUS_GROUP_FORM,
      blurb: "To participate in a focus group for Epoch Lag, click below!",
    },
    {
      label: "Virtual Demo",
      href: VIRTUAL_DEMO_FORM,
      blurb: "For a virtual demo of how to use Epoch Lag, click below!",
    },
  ],
});

const definition: Section = {
  kind: "definition",
  pronunciation: "ˈe-pək’ lag; or epic lag",
  body: [
    "The intentional pause between eras, not rushing into the next epoch, but lingering to absorb lessons, memories, or meaning from the last.",
    "It’s an acknowledgment that progress doesn’t erase the past, and that carrying pieces of an older epoch into the new one brings continuity, depth, and meaning.",
  ],
};

export const ARCHIVE: Issue[] = [
  {
    slug: "issue-14",
    number: 14,
    date: "December 29, 2026",
    dateISO: "2026-12-29",
    title: "Today’s moments. Tomorrow’s memories.",
    teaser:
      "It’s the little moments that make Christmas special. Capture the whole story.",
    cover: "/newsletters/issue-14/hero.jpg",
    sections: [
      {
        kind: "image",
        src: "/newsletters/issue-14/hero.jpg",
        alt: "A little boy in overalls with his arms raised, sitting beside a Christmas tree and a red stocking",
        width: "default",
        rounded: false,
      },
      {
        kind: "paragraph",
        text: "The laughter around the table. The familiar songs playing in the background. The excitement of opening presents. The stories you’ve heard a hundred times but never get tired of hearing.",
      },
      {
        kind: "paragraph",
        text: "It’s the little moments that make Christmas special. And often, they’re the ones we wish we could revisit years later.",
      },
      {
        kind: "paragraph",
        text: "This Christmas, capture the whole story.",
        bold: true,
      },
      {
        kind: "paragraph",
        text: "With Epoch Lag, you can preserve the moments that matter in more ways than one.",
      },
      {
        kind: "iconFeatures",
        items: [
          {
            icon: {
              src: "/newsletters/issue-14/record.png",
              alt: "A record button with a microphone",
            },
            iconWidth: 84,
            title: "Record their voices.",
            body: "Capture a loved one telling a story while you’re together, or invite them to answer a question in their own voice.",
          },
          {
            icon: {
              src: "/newsletters/issue-14/tags.png",
              alt: "Places, People and Date tags",
            },
            iconWidth: 119,
            title: "Bring your memories to life.",
            body: "Add photos, videos, music, dates, and places to remember not just what happened, but how it felt.",
          },
          {
            icon: {
              src: "/newsletters/issue-14/avatars.png",
              alt: "Photos of two family members and 3 more",
            },
            iconWidth: 95,
            title: "Keep your loved ones close.",
            body: "Save your memories in a private space and share them with the friends and family who matter most.",
          },
        ],
      },
      {
        kind: "paragraph",
        text: "Because one day, the Christmas you’re celebrating right now will be a memory you’ll want to return to.",
      },
      {
        kind: "ctaButton",
        label: "Capture a Christmas Memory",
        href: "/",
      },
      {
        kind: "paragraph",
        align: "center",
        text: "Merry Christmas, — The Epoch Lag Team",
      },
    ],
  },
  {
    slug: "issue-13",
    number: 13,
    date: "December 29, 2026",
    dateISO: "2026-12-29",
    title: "Every tradition has a story.",
    teaser:
      "The ornaments, the recipes, the little rituals. Every tradition has a story.",
    cover: "/newsletters/issue-13/hero.jpg",
    sections: [
      {
        kind: "image",
        src: "/newsletters/issue-13/hero.jpg",
        alt: "A toddler reaching up to touch a red ornament on a Christmas tree",
        width: "default",
        rounded: false,
      },
      {
        kind: "paragraph",
        text: "The ornaments we hang every year. The recipes passed down through generations. The movies we watch, the songs we sing, and the little rituals that make Christmas feel like Christmas.",
      },
      {
        kind: "paragraph",
        text: "Some traditions have been part of our lives for as long as we can remember. But have you ever wondered how they began?",
      },
      {
        kind: "paragraph",
        text: "Maybe a favorite recipe came from a grandparent. Or a family tradition started long before you were born.",
      },
      {
        kind: "paragraph",
        text: "This Christmas, discover the stories behind your traditions.",
        bold: true,
      },
      {
        kind: "paragraph",
        text: "Ask your loved ones about the Christmases they grew up with, the traditions they remember, and the memories they’ve carried with them.",
      },
      {
        kind: "paragraph",
        text: "Here’s a question to get you started:",
      },
      {
        kind: "image",
        src: "/newsletters/issue-13/inspo.png",
        alt: "A Holiday prompt card: What’s a Christmas tradition from your childhood that you still cherish?",
        width: "small",
        rounded: false,
      },
      {
        kind: "paragraph",
        text: "With Epoch Lag, you can send thoughtful questions to your loved ones, hear their answers in their own voices, and preserve those stories to revisit and share.",
      },
      {
        kind: "paragraph",
        text: "Because traditions are about more than what we do every year. They’re about the people and stories that make them meaningful.",
      },
      {
        kind: "ctaButton",
        label: "Ask About a Tradition",
        href: "/",
      },
      {
        kind: "paragraph",
        align: "center",
        text: "Happy Holidays, — The Epoch Lag Team",
      },
    ],
  },
  {
    slug: "issue-12",
    number: 12,
    date: "December 24, 2026",
    dateISO: "2026-12-24",
    title: "All the little things that make Christmas magical.",
    teaser:
      "Remember how it all felt? Take a little trip down memory lane this Christmas.",
    cover: "/newsletters/issue-12/hero.jpg",
    sections: [
      {
        kind: "image",
        src: "/newsletters/issue-12/hero.jpg",
        alt: "A Christmas tree glowing with lights in a warm living room",
        width: "default",
        rounded: false,
      },
      {
        kind: "paragraph",
        text: "The excitement of decorating the tree. The twinkling lights. The Christmas movies you’d watch over and over. The anticipation of waking up on Christmas morning.",
      },
      {
        kind: "paragraph",
        text: "Remember how it all felt?",
      },
      {
        kind: "paragraph",
        text: "For many of us, Christmas holds some of our most cherished childhood memories. The little traditions, familiar sounds, and moments that made the season feel so special. And while we may grow older, those memories stay with us.",
      },
      {
        kind: "paragraph",
        text: "This Christmas, take a little trip down memory lane.",
        bold: true,
      },
      {
        kind: "paragraph",
        text: "With Epoch Lag, you can revisit your favorite childhood memories, tell the stories behind them in your own voice, and bring them to life with photos, videos, music, and more.",
      },
      {
        kind: "image",
        src: "/newsletters/issue-12/strip.jpg",
        mobileSrc: "/newsletters/issue-12/strip-m.jpg",
        alt: "Three childhood Christmas memories as polaroids: 22 Dec 1995, 24 Dec 1998 with the note “Grandma with aunt Suzan”, and 25 Dec 2001 with a voice recording",
        width: "wide",
        rounded: false,
      },
      {
        kind: "paragraph",
        text: "Because the magic of Christmas isn’t just in the moments we create. It’s also in the ones we remember.",
      },
      {
        kind: "paragraph",
        align: "center",
        bold: true,
        text: "Tell your Christmas story",
      },
      { kind: "appBadges" },
    ],
  },
  {
    slug: "issue-11",
    number: 11,
    date: "November 26, 2026",
    dateISO: "2026-11-26",
    title: "There’s always something to be thankful for.",
    teaser:
      "This Thanksgiving, ask someone a simple question: what are you most thankful for this year?",
    cover: "/newsletters/issue-11/hero.webp",
    sections: [
      {
        kind: "image",
        src: "/newsletters/issue-11/hero.webp",
        alt: "A man carving a Thanksgiving turkey in a vintage family photo",
        width: "wide",
        rounded: false,
      },
      {
        kind: "paragraph",
        text: "Thanksgiving is a time to slow down, appreciate the people in our lives, and reflect on the moments that matter most.",
      },
      {
        kind: "paragraph",
        text: "Whether you’re gathered around the table or connecting from miles away, it’s a chance to share stories, revisit memories, and learn something new about the people you love.",
      },
      {
        kind: "paragraph",
        text: "This Thanksgiving, ask someone a simple question:",
      },
      {
        kind: "prompt",
        question: "What are you most thankful for this year?",
        image: {
          src: "/newsletters/issue-11/gratitude-card.webp",
          alt: "A Gratitude prompt card: What are you most thankful for this year?",
        },
      },
      {
        kind: "paragraph",
        text: "With Epoch Lag, you can ask the people closest to you meaningful questions, hear their answers in their own voices, and preserve those conversations for years to come.",
      },
      {
        kind: "paragraph",
        text: "Because sometimes, the greatest gift is simply taking the time to listen.",
      },
      {
        kind: "paragraph",
        align: "center",
        text: "Happy Thanksgiving, — The Epoch Lag Team",
      },
      { kind: "appBadges" },
      { kind: "heading", text: "Other Opportunities" },
      opportunities(),
    ],
  },
  {
    slug: "issue-10",
    number: 10,
    date: "November 19, 2026",
    dateISO: "2026-11-19",
    title: "This Thanksgiving, make room for more stories.",
    teaser:
      "Turn this year’s Thanksgiving conversations into lasting memories with Epoch Lag.",
    cover: "/newsletters/issue-10/hero.webp",
    sections: [
      {
        kind: "image",
        src: "/newsletters/issue-10/hero.webp",
        alt: "A family gathered around the Thanksgiving table in a vintage photo",
        width: "wide",
        rounded: false,
      },
      {
        kind: "paragraph",
        text: "Thanksgiving brings us together. It’s a time to reconnect, share memories, and learn a little more about the people we love.",
      },
      {
        kind: "paragraph",
        text: "With Epoch Lag, you can turn those everyday conversations into lasting memories, whether you’re gathered around the same table or connecting from miles away.",
      },
      { kind: "heading", text: "Here’s how it works" },
      {
        kind: "split",
        imageSide: "right",
        imageWidth: "sm",
        image: {
          src: "/newsletters/issue-10/step1-card.webp",
          alt: "A Gratitude prompt card: What are you most thankful for this year?",
        },
        body: [
          "01 — Start a conversation.",
          "Sometimes, all it takes is a good question. Send a thoughtful prompt to a friend or family member and invite them to share their story.",
        ],
      },
      {
        kind: "split",
        imageSide: "left",
        imageWidth: "sm",
        image: {
          src: "/newsletters/issue-10/step2-mic.webp",
          alt: "Epoch Lag voice recording button",
        },
        body: [
          "02 — Capture their voice.",
          "Let your family respond in their own voice, or record them telling a story when you’re together. Capture the laughter, the emotions, and the little details that make each story unique.",
        ],
      },
      {
        kind: "split",
        imageSide: "right",
        imageWidth: "sm",
        image: {
          src: "/newsletters/issue-10/step3-photo.webp",
          alt: "A family photo dated 26 Nov, 1995",
        },
        body: [
          "03 — Bring the memory to life.",
          "Save those stories and add photos, videos, music, dates, and places to give them more meaning and context. Keep them for yourself or share them with your loved ones.",
        ],
      },
      {
        kind: "paragraph",
        align: "center",
        text: "Download the app and start a conversation.",
      },
      { kind: "appBadges" },
      {
        kind: "paragraph",
        align: "center",
        text: "Happy Thanksgiving, — The Epoch Lag Team",
      },
      { kind: "heading", text: "Other Opportunities" },
      opportunities(),
    ],
  },
  {
    slug: "issue-09",
    number: 9,
    date: "November 4, 2026",
    dateISO: "2026-11-04",
    title: "Why we hold on to voicemails, and what we do next.",
    teaser:
      "On voicemails, why a regular Tuesday is the best day to record, and three prompts worth sending this week.",
    cover: "/newsletters/issue-09/cover.webp",
    sections: [
      definition,
      {
        kind: "image",
        src: "/newsletters/issue-09/stella-levi.jpg",
        alt: "Artwork of colourful painted silhouettes in profile with speech bubbles above and between them.",
        width: "wide",
        rounded: false,
      },
      {
        kind: "paragraph",
        align: "center",
        text: "Artist: Stella Levi, 2025.",
      },
      {
        kind: "paragraph",
        text:
          "Capture even part of a story, starting with just a simple voicemail or message. Epoch Lag helps you record the voices of the people you love while they’re here to share their stories, in their own words.",
      },
      { kind: "heading", text: "Voices and Stories" },
      {
        kind: "featureList",
        items: [
          {
            lead: "Record their voice.",
            body:
              "Sit down with a parent or grandparent and capture their stories as they tell them, laugh and all.",
          },
          {
            lead: "Never wonder what to ask.",
            body:
              "Our prompts give you easy conversation starters, from “What was your first job?” to “How did you meet Grandma?”",
          },
          {
            lead: "Keep it all in one place.",
            body:
              "Their voice and their stories live together, so they don’t vanish with your next phone upgrade.",
          },
        ],
      },
      {
        kind: "pullquote",
        text: "The best time to record is a regular Tuesday, not a hard day.",
      },
      {
        kind: "image",
        src: "/newsletters/issue-09/recording-screen.png",
        alt: "Epoch Lag recording screen showing a live waveform, a 0:34 timer, and record / media controls.",
      },
      {
        kind: "ctaButton",
        label: "Start recording in Epoch Lag →",
        href: "https://www.epochlag.com",
      },
      { kind: "heading", text: "Prompts Worth Sending This Week" },
      {
        kind: "prompt",
        question: "What’s a phrase your parents always used to say?",
      },
      {
        kind: "prompt",
        question: "What family tradition do you cherish the most, and why?",
      },
      {
        kind: "prompt",
        question:
          "Who in your family do you wish you had more time with?",
      },
      { kind: "heading", text: "Other Opportunities" },
      opportunities(),
    ],
  },
  {
    slug: "issue-08",
    number: 8,
    date: "October 21, 2026",
    dateISO: "2026-10-21",
    title: "What we believe.",
    teaser:
      "A short manifesto on the beliefs that guide every decision at Epoch Lag.",
    cover: "/newsletters/issue-08/cover.webp",
    sections: [
      { kind: "paragraph", text: "Life is a wonderful journey." },
      { kind: "paragraph", text: "Everyone has a powerful story." },
      { kind: "paragraph", text: "In humanity and human connection." },
      { kind: "paragraph", text: "The future belongs to optimists." },
      { kind: "paragraph", text: "There is much to be optimistic about." },
      {
        kind: "paragraph",
        text: "The past holds truths that make the present more interesting.",
      },
      {
        kind: "paragraph",
        text: "Learning from the past helps make the future more exciting.",
      },
      {
        kind: "paragraph",
        text:
          "Few things surpass a good question, followed by deeper ones, leading to stronger understanding and connection.",
      },
      { kind: "paragraph", text: "Listening drives connection." },
      { kind: "paragraph", text: "Connection is rooted in trust." },
      { kind: "paragraph", text: "Trust is built on understanding." },
      {
        kind: "paragraph",
        text: "Understanding leads to empathy and compassion.",
      },
      { kind: "paragraph", text: "Compassion makes us better people." },
      {
        kind: "paragraph",
        text:
          "It’s ultimately about people and sharing life together — stories, ups and downs, memories, lessons, moments of joy.",
      },
      { kind: "paragraph", text: "Reflecting on life comprises epochs." },
      {
        kind: "paragraph",
        text: "There’s a lag in our epochs that we carry forward.",
      },
      { kind: "paragraph", text: "This makes life richer." },
      { kind: "paragraph", text: "Epoch Lag." },
      {
        kind: "image",
        src: "/newsletters/issue-08/hudson-river.png",
        alt: "Hudson River Scene by John Frederick Kensett, 1857.",
        width: "wide",
        rounded: false,
      },
      {
        kind: "paragraph",
        align: "center",
        text: "John Frederick Kensett (1816–1872), 1857.",
      },
    ],
  },
  {
    slug: "issue-07",
    number: 7,
    date: "September 30, 2026",
    dateISO: "2026-09-30",
    title: "More inspiring ways to build your Lag",
    teaser:
      "Four new features — Conversations, Day in Review, Places, and Find Inspiration — plus Bella on recording her grandparents’ stories.",
    cover: "/newsletters/issue-07/cover.webp",
    sections: [
      definition,
      { kind: "paragraph", text: "More inspiring ways to build your Lag." },
      { kind: "heading", text: "Explore Features" },
      { kind: "paragraph", text: "Use new features to craft your Lag." },
      {
        kind: "image",
        src: "/newsletters/issue-07/stories-feed.png",
        alt: "Stories weren’t meant to disappear in a feed",
      },
      {
        kind: "paragraph",
        text: "Stories weren’t meant to disappear in a feed.",
      },
      {
        kind: "image",
        src: "/newsletters/issue-07/features.png",
        alt: "Conversations, Day in Review, Places, and Find Inspiration",
      },
      {
        kind: "paragraph",
        text: "We’ve added four new features (Conversations, Day in Review, Places, Find Inspiration) to simplify and strengthen how you can build your Lags.",
      },
      {
        kind: "image",
        src: "/newsletters/issue-07/day-in-review.png",
        alt: "Day in Review feature",
      },
      {
        kind: "paragraph",
        text: "“Day in Review” allows you to build upon memories traveling back in time.",
      },
      {
        kind: "image",
        src: "/newsletters/issue-07/places.png",
        alt: "Places feature on the map",
      },
      {
        kind: "paragraph",
        text: "Travel the map to revisit fond memories, easily crafting stories and building Lags as you go.",
      },
      {
        kind: "image",
        src: "/newsletters/issue-07/find-inspiration.png",
        alt: "Find Inspiration feature",
      },
      {
        kind: "paragraph",
        text: "Looking for inspiration? Each week we share prompts to foster ideas for new Lags.",
      },
      {
        kind: "paragraph",
        text: "Or send prompts to friends and family to more deeply connect, learn something new, and hear their stories.",
      },
      { kind: "heading", text: "A Prompt Worth Sending This Week" },
      {
        kind: "prompt",
        question: "What’s the moment you knew a friendship was going to last?",
        followup:
          "Share the prompt with a friend, or share an answer to the prompt with a friend, telling them your side of the story.",
        image: { src: "/newsletters/issue-07/prompt.png", alt: "Prompt card" },
      },
      { kind: "heading", text: "A Note From a User" },
      { kind: "paragraph", text: "On connecting with grandparents —" },
      {
        kind: "story",
        body: [
          "“They tell me a lot of stories, but I like to record them because I’m not confident that I’ll be able to remember all these little details.",
          "It’s really nice to just hear their voice and remember the moment of them telling me that story, and just envision part of their life.”",
        ],
        attribution: "From Bella Cartiera, 20, Connecticut",
        image: { src: "/newsletters/issue-07/bella-video.png", alt: "Bella’s video thumbnail" },
      },
      { kind: "paragraph", text: "Click on the video to learn more." },
      { kind: "heading", text: "Other Opportunities" },
      opportunities(),
    ],
  },
  {
    slug: "issue-06",
    number: 6,
    date: "September 17, 2026",
    dateISO: "2026-09-17",
    title: "Lag from any device",
    teaser:
      "Our new web app is here — build and share your Lags from anywhere, plus Brittany on turning her biggest regret into a story for her family.",
    cover: "/newsletters/issue-06/cover.webp",
    sections: [
      definition,
      {
        kind: "paragraph",
        text: "Record your Lag whenever and wherever the moment strikes.",
      },
      { kind: "heading", text: "Explore our new web app" },
      { kind: "paragraph", text: "Create and share your Lags from anywhere." },
      {
        kind: "image",
        src: "/newsletters/issue-06/webapp-hero.png",
        alt: "Epoch Lag web app",
      },
      {
        kind: "linkParagraph",
        prefix: "Login through our site: ",
        linkText: "www.epochlag.com",
        linkHref: "https://www.epochlag.com",
        suffix: ".",
      },
      {
        kind: "image",
        src: "/newsletters/issue-06/browser-build.png",
        alt: "Building a Lag in the browser",
      },
      {
        kind: "paragraph",
        text: "Build your Lag from start to finish, right in your browser.",
      },
      {
        kind: "paragraph",
        text: "Add files straight from your device, or record audio and video in the moment.",
      },
      {
        kind: "image",
        src: "/newsletters/issue-06/write-prompt.png",
        alt: "Write your own prompt",
      },
      { kind: "paragraph", text: "Want to write your own prompt?" },
      {
        kind: "paragraph",
        text: "Our web app lets you ask yourself or a loved one the questions you’ve always wanted to explore.",
      },
      {
        kind: "image",
        src: "/newsletters/issue-06/inspiration-tab.png",
        alt: "Inspiration tab in the web app",
      },
      {
        kind: "paragraph",
        text: "If you’re looking for some ideas about what to talk about next, explore the inspiration tab.",
      },
      {
        kind: "paragraph",
        text: "See what memories other users have been sharing to inspire your next Lag.",
      },
      { kind: "heading", text: "A Prompt Worth Sending This Week" },
      {
        kind: "prompt",
        question:
          "What’s something you learned about yourself during a challenging time?",
        followup:
          "Sharing what you learn during difficult times helps you connect more deeply with loved ones who are facing challenges of their own.",
        image: { src: "/newsletters/issue-06/prompt.png", alt: "Prompt card" },
      },
      {
        kind: "paragraph",
        text: "Would you be willing to offer feedback on our new web app?",
      },
      {
        kind: "paragraph",
        text: "Please sign up for a 15 minute demo of our web app and receive a $15 Amazon gift card.",
      },
      {
        kind: "linkParagraph",
        prefix: "",
        linkText: "Click to sign up for your 15 minute virtual demo",
        linkHref: VIRTUAL_DEMO_FORM,
        suffix: " — thank you!",
      },
      { kind: "heading", text: "A Note From a User" },
      {
        kind: "story",
        body: [
          "“Thanks to a prompt that I came across on Epoch Lag, I was inspired to tell a story about my biggest regret in life, which is not living my life more fully and letting fear get in the way of new experiences.",
          "I hope that, in turn, my story can serve as a valuable lesson for my family when they read it.”",
        ],
        attribution: "From Brittany, 36, Chicago",
        image: { src: "/newsletters/issue-06/brittany.png", alt: "Brittany’s photo" },
      },
      { kind: "heading", text: "Other Opportunities" },
      opportunities(),
    ],
  },
  {
    slug: "issue-05",
    number: 5,
    date: "September 2, 2026",
    dateISO: "2026-09-02",
    title: "Give every memory a time, place, and story",
    teaser:
      "What a Lag is, how to make your first one, and Alexis on capturing the moments that make her family’s memories.",
    cover: "/newsletters/issue-05/cover.webp",
    sections: [
      definition,
      {
        kind: "paragraph",
        text: "Give every memory a time, place, and story.",
      },
      { kind: "heading", text: "What’s a Lag?" },
      { kind: "paragraph", text: "Let us show you how to preserve your memory." },
      {
        kind: "split",
        imageSide: "right",
        image: { src: "/newsletters/issue-05/hero.png", alt: "Creating a Lag in Epoch Lag" },
        body: [
          "A Lag is more than just a story. It’s a moment, memory, or experience captured in time and place.",
          "Each Lag can include the people, location, and date connected to the story, creating a richer snapshot of the moments that matter.",
          "Whether it’s a spontaneous adventure, a family tradition, or an unforgettable experience, Lags help preserve the story behind the memory and the people who shared it.",
        ],
      },
      { kind: "image", src: "/newsletters/issue-05/howto-1.png", alt: "Tell your story and pick a location and date" },
      {
        kind: "paragraph",
        text: "Once you select the create button at the bottom of your screen, start crafting your Lag! Begin by telling your story and selecting the location and date.",
      },
      { kind: "image", src: "/newsletters/issue-05/howto-2.png", alt: "Add people to your Lag and share it" },
      {
        kind: "paragraph",
        text: "After you’ve ironed out the details, add those who were a part of your story. Congratulations, you just created a Lag!",
      },
      { kind: "paragraph", text: "Last but not least, share your Lag with friends and family!" },
      { kind: "heading", text: "A Prompt Worth Sending This Week" },
      {
        kind: "prompt",
        question: "What role did your grandparents play in your life?",
        followup:
          "Or — since school is about to start: What’s a first-day-of-school memory you’ll never forget?",
        image: { src: "/newsletters/issue-05/prompt.png", alt: "Prompt card" },
      },
      { kind: "heading", text: "Hear Alexis’s Story" },
      {
        kind: "split",
        image: { src: "/newsletters/issue-05/alexis.png", alt: "Alexis’s video thumbnail" },
        imageSide: "right",
        body: [
          "Meet Alexis. As a mother, she knows how quickly life’s special moments can pass.",
          "Hear her share how Epoch Lag helps her capture the people, places, and stories that make her family’s memories worth holding onto.",
          "Click on the video to learn more.",
        ],
      },
      {
        kind: "paragraph",
        text: "Big thank you to Alexis for sharing! Please reach out to share your stories as well!",
      },
      { kind: "heading", text: "Prompts at your fingertips!" },
      {
        kind: "split",
        image: {
          src: "/newsletters/issue-05/prompts-feature.png",
          alt: "Prompts illustration",
        },
        imageSide: "left",
        imageWidth: "sm",
        body: [
          "Every story starts with a spark. Use prompts crafted to help you kickstart your next Lag, whether you’re jumping into a forgotten era, reconnecting with family, or rediscovering a lost recipe.",
          "Send a prompt to a loved one, see where it takes you, and let the Lag do its thing.",
          "Found a prompt that took your story somewhere unexpected? Share it with us, and it might land in our upcoming issue.",
        ],
      },
      { kind: "heading", text: "Other Opportunities" },
      opportunities(),
    ],
  },
  {
    slug: "issue-04",
    number: 4,
    date: "August 19, 2026",
    dateISO: "2026-08-19",
    title: "A simple step to bring you closer",
    teaser: "Too many of our users have zero connections. Here’s how to fix that — plus Eileen’s story.",
    cover: "/newsletters/issue-04/cover.webp",
    sections: [
      definition,
      { kind: "paragraph", text: "Connect before it’s too late." },
      { kind: "heading", text: "We have a problem." },
      { kind: "paragraph", text: "Too many of our users have 0 connections." },
      { kind: "paragraph", text: "Let us show you how to fix that." },
      { kind: "image", src: "/newsletters/issue-04/connections-1.png", alt: "Profile screen showing the connections list" },
      {
        kind: "paragraph",
        text: "In your profile section, click on your connections. Once you see the list of your connections, click the plus button in the top right of your screen.",
      },
      { kind: "image", src: "/newsletters/issue-04/connections-2.png", alt: "Contact list with invite buttons" },
      {
        kind: "paragraph",
        text: "Once you can see the list of your contacts, click “invite” to send them a link to download Epoch Lag!",
      },
      { kind: "paragraph", text: "That way, you can share all of your moments together easily." },
      { kind: "heading", text: "A Prompt Worth Sending This Week" },
      {
        kind: "prompt",
        question: "What’s a moment that reminded you you’re not alone?",
        followup: "Send it to that special person that makes you feel more connected, or keep the moment for yourself.",
        image: { src: "/newsletters/issue-04/prompt.png", alt: "Prompt card" },
      },
      { kind: "heading", text: "Hear Eileen’s Story" },
      {
        kind: "split",
        image: { src: "/newsletters/issue-04/eileen-video.png", alt: "Eileen’s video thumbnail" },
        imageSide: "right",
        body: [
          "Meet Eileen.",
          "An artist, dancer, and most importantly, a great aunt.",
          "This is how she captured her memories.",
          "Click on the video to learn more.",
        ],
      },
      { kind: "heading", text: "A Story We Heard This Week" },
      {
        kind: "story",
        body: [
          "“Under the prompt ‘Sharing food memories,’ I recently shared my story of my Grandmother cooking me Jollof Rice when she used to come visit us. It brought back a lot of memories of the old times.”",
        ],
        attribution: "From Paul",
        image: { src: "/newsletters/issue-04/story.png", alt: "Story illustration" },
      },
      {
        kind: "paragraph",
        text: "Shared, interactive family cookbooks is a great use of Epoch Lag. You can also include images or videos of the making!",
      },
      { kind: "heading", text: "Other Opportunities" },
      opportunities(),
    ],
  },
  {
    slug: "issue-03",
    number: 3,
    date: "August 7, 2026",
    dateISO: "2026-08-07",
    title: "Your moments, together",
    teaser: "Introducing the Moments tab — countdowns for the milestones you don’t want to miss.",
    cover: "/newsletters/issue-03/cover.webp",
    sections: [
      definition,
      { kind: "paragraph", text: "Your moment. Our time together." },
      { kind: "heading", text: "What’s New This Week" },
      { kind: "heading", text: "Introducing Moments: never miss what matters" },
      {
        kind: "paragraph",
        text: "We just added a new tab to help you stay on top of the milestones in your life and the lives of people you care about. Moments lets you create a countdown for any occasion. Then tag friends or family so they get invited too.",
      },
      { kind: "image", src: "/newsletters/issue-03/moments-1.png", alt: "Moments tab" },
      {
        kind: "paragraph",
        text: "Adding a moment takes seconds: pick an event type, give it a title and photo, choose a date, and tag whoever’s involved. We’ll remind you as the date approaches so nothing slips through the cracks.",
      },
      { kind: "image", src: "/newsletters/issue-03/moments-2.png", alt: "Creating a moment" },
      { kind: "paragraph", text: "Check out the new Moments tab and add your first one today!" },
      { kind: "heading", text: "A Prompt Worth Sending This Week" },
      {
        kind: "prompt",
        question: "What does ‘growing together’ in a relationship mean?",
        followup: "Send it to your loved one. Send it to an old friend. Answer it yourself, and share your story with friends and family.",
        image: { src: "/newsletters/issue-03/prompt.png", alt: "Prompt card" },
      },
      { kind: "heading", text: "This Week’s How-To" },
      {
        kind: "split",
        image: { src: "/newsletters/issue-03/howto.png", alt: "Invite screen" },
        imageSide: "right",
        body: [
          "Have someone you want to share your life with? Invite them to Epoch Lag!",
          "When they join, you both get 30 extra days free. No catch, just more time to relive the good memories together.",
          "The invite button lives at the top right of your homescreen under “Challenge”. Click it to get started today.",
        ],
      },
      { kind: "heading", text: "A Story We Heard This Week" },
      {
        kind: "story",
        body: [
          "“My great auntie means the world to me. She is an amazing artist, passionate dancer, and my best friend. She recently came to visit me while I was recovering at home. While spending time together on the couch, chatting and sketching one another, Mr. Finneas decided it was time to check on how the portrait was coming along!”",
        ],
        attribution: "From Sadie",
        image: { src: "/newsletters/issue-03/story.png", alt: "Story illustration" },
      },
      { kind: "heading", text: "Other Opportunities" },
      opportunities(),
    ],
  },
  {
    slug: "issue-02",
    number: 2,
    date: "July 22, 2026",
    dateISO: "2026-07-22",
    title: "Share a cherished memory this week",
    teaser: "The traditions we hope never change — and a story from Isabel about a day at the beach with her grandmother.",
    cover: "/newsletters/issue-02/cover.webp",
    sections: [
      definition,
      { kind: "heading", text: "This Week’s How-To" },
      {
        kind: "paragraph",
        text: "One of the most important parts about Epoch Lag is sharing your memories with your loved ones. Shoot them a text to join the app and share a prompt or story with a person you cherish!",
      },
      { kind: "image", src: "/newsletters/issue-02/howto.png", alt: "How-to screen" },
      { kind: "heading", text: "A Prompt Worth Sending This Week" },
      {
        kind: "prompt",
        question: "What’s a tradition in your family that you hope never changes? How did this tradition begin?",
        followup: "Send it to a grandparent. Send it to an old friend. Answer it yourself, and share your story with friends and family.",
        image: { src: "/newsletters/issue-02/prompt.png", alt: "Prompt card" },
      },
      { kind: "heading", text: "Coming Soon" },
      {
        kind: "split",
        image: { src: "/newsletters/issue-02/coming-soon.png", alt: "On this day preview" },
        imageSide: "right",
        body: [
          "Look out for our new update in the next coming week! You’ll be able to relive your stories from this exact date in past years, all in one place. Swipe through your memory timeline and turn a favorite photo into a story with just a tap.",
        ],
      },
      { kind: "heading", text: "A Story We Heard This Week" },
      {
        kind: "story",
        body: [
          "This week, a user shared a story about keeping a family tradition alive: annual trips to the beach with her grandmother, a ritual she’s been part of since birth.",
          "As the years passed, the rest of the family drifted away from the tradition — but she didn’t let it fade. Instead, she made it her own, taking her grandmother for a day at the beach, just the two of them.",
          "It’s a reminder that reflecting on memories matters just as much as making new ones.",
        ],
        attribution: "From Isabel",
        image: { src: "/newsletters/issue-02/story.png", alt: "Beach story illustration" },
      },
      { kind: "heading", text: "Other Opportunities" },
      opportunities(),
    ],
  },
  {
    slug: "issue-01",
    number: 1,
    date: "July 10, 2026",
    dateISO: "2026-07-10",
    title: "Your family’s whole story, in one private place",
    teaser:
      "Three new prompt categories, how to send your first story in about 60 seconds, and a family’s story about an old oak tree.",
    cover: "/newsletters/issue-01/cover.webp",
    sections: [
      {
        kind: "hero",
        image: { src: "/newsletters/issue-01/Inspiration.png", alt: "Epoch Lag Inspiration tab" },
        headline: "Your family’s whole story, in one private place.",
        checklist: [
          "Private and secure by default",
          "Gentle prompts that inspire storytelling",
          "Photos, videos, voice, and text capabilities",
          "Memories to share with your family",
        ],
        showAppBadges: true,
      },
      { kind: "divider" },
      {
        kind: "prompt",
        question: "When was the last time you asked someone you love to tell you a story?",
        followup:
          "Not “how was your day” or “how are the kids.” A real story. One with a beginning, with an end, and containing a truth.",
      },
      {
        kind: "paragraph",
        text: "Most of us can’t remember. And that’s exactly why we’re here.",
      },
      { kind: "heading", text: "What’s New This Month" },
      {
        kind: "split",
        imageSide: "right",
        image: {
          src: "/newsletters/issue-01/image2.png",
          alt: "Kindness prompt on the Epoch Lag Inspiration tab",
        },
        body: [
          "We just launched our three newest prompt categories: Milestones, Loss, and Gratitude. Twenty-one new questions designed to open conversations that actually go somewhere.",
          "A few of our favorites from the batch:",
          "“Tell me about someone you wish you could have one more conversation with.”",
          "“What is a kindness someone showed you that you have never forgotten?”",
          "“What is something you finished that you once thought you never could?”",
          "They live in the Inspiration tab now. Browse by category or let the app surface one for you.",
        ],
      },
      { kind: "heading", text: "This Week’s How-To" },
      {
        kind: "paragraph",
        text: "If you haven’t sent a story yet, here’s how it works in about 60 seconds.",
      },
      {
        kind: "gallery",
        images: [
          { src: "/newsletters/issue-01/Homescreen.png", alt: "Home screen with the + button expanded" },
          { src: "/newsletters/issue-01/New story.png", alt: "New Story — title and cover picker" },
          { src: "/newsletters/issue-01/New story content.png", alt: "New Story — content editor" },
        ],
      },
      {
        kind: "steps",
        items: [
          "Tap the + button on your home screen.",
          "Choose “Tell a Story.”",
          "Write the title of your story and choose a cover image.",
        ],
      },
      {
        kind: "gallery",
        images: [
          {
            src: "/newsletters/issue-01/New story full content.png",
            alt: "Story editor with photos, audio, and text",
          },
          { src: "/newsletters/issue-01/Success Screen.png", alt: "Story Created success screen" },
          { src: "/newsletters/issue-01/multiple selections.png", alt: "Send story to contacts" },
        ],
      },
      {
        kind: "steps",
        items: [
          "Tell the story you’ve been waiting to tell, forgot about, or would like to share with family and friends.",
          "Choose someone to send it to, add a personal note if you want.",
        ],
      },
      {
        kind: "paragraph",
        text: "That’s it. When they respond, their story saves automatically to your shared Library. No chasing, no losing it in a thread somewhere.",
      },
      {
        kind: "linkParagraph",
        prefix: "Get started on our ",
        linkText: "website",
        linkHref: "https://epochlag.com",
        suffix: ".",
      },
      {
        kind: "opportunitiesHero",
        image: {
          src: "/newsletters/issue-01/opportunities-cropped.jpg",
          alt: "A field of daisies",
        },
        title: "Other Opportunities:",
        items: [
          {
            blurb: "If you would like to provide feedback for the Epoch Lag app, please click below:",
            label: "Feedback Survey",
            href: FEEDBACK_FORM,
          },
          {
            blurb: "If you would be willing to participate in a focus group for Epoch Lag, please click below:",
            label: "Focus Group Survey",
            href: FOCUS_GROUP_FORM,
          },
        ],
      },
      { kind: "socials" },
      {
        kind: "duo",
        left: {
          title: "Prompt worth sending this week",
          body: [
            "“What is something about where you grew up that you are grateful for today?”",
            "Send it to a parent. Send it to an old friend. Answer it yourself, and share your story with friends and family.",
          ],
        },
        right: {
          title: "A story we heard this week",
          body: [
            "One of our users sent their family a story on a beautiful old oak tree using text, pictures, and audio. A way to memorialize the old family oak tree before it has to be taken down. A story the family is cherishing and will for a long time to come.",
            "That’s the whole point.",
          ],
        },
      },
      { kind: "divider" },
      {
        kind: "paragraph",
        align: "center",
        text: "Thank you for reading and for your support of what we are building at Epoch Lag. Your support and feedback are invaluable as we continue to build and improve the experience we offer.",
      },
      { kind: "divider" },
    ],
  },
];

export function getIssueBySlug(slug: string): Issue | undefined {
  return ARCHIVE.find((i) => i.slug === slug);
}
