import { EditorialArticle } from '../models/brand-content.model';

export const EDITORIAL_ARTICLES: EditorialArticle[] = [
  {
    slug: 'a-calmer-way-to-read-health-information',
    brand: 'maryann',
    category: 'Health literacy',
    title: 'A calmer way to read health information',
    summary: 'When every search brings another answer, a few steady questions can help you make sense of what you are reading—and what to ask next.',
    readingTime: '6 minute read',
    heroImage: '/images/health-article.jpg',
    heroAlt: 'Two people having a focused conversation at a table',
    heroCaption: 'Clear conversations can make complicated information feel more manageable.',
    note: 'This editorial preview is for general education and is not personal medical advice. For decisions about your health, speak with a qualified professional who knows your situation.',
    sections: [
      {
        heading: 'Start with the question you actually have',
        paragraphs: [
          'A search can begin with one small worry and quickly become a wall of unfamiliar words, dramatic headlines, and advice that seems to point in every direction. Before opening another tab, pause and write down the question you hoped to answer. A sentence in your own words is a useful compass.',
          'For example: “I want to understand what this test is for” is easier to work with than a list of worst-case possibilities. The goal is not to diagnose yourself from a screen. It is to find information that helps you have a better conversation with someone qualified to guide your care.',
        ],
        pullQuote: 'Let curiosity lead the search—not fear.',
      },
      {
        heading: 'Look at who is speaking, and why',
        paragraphs: [
          'Good health information makes its source easy to find. Look for the author’s credentials, the organization behind the page, the date it was reviewed, and links to the evidence being discussed. A confident tone is not the same thing as reliable information, and a polished design cannot tell you whether a claim is well supported.',
          'Notice the purpose of the page, too. Is it explaining a topic, selling a product, or collecting attention with a startling claim? These purposes can overlap. A little transparency about authorship, evidence, and commercial interests gives you more context for deciding how much weight to give the information.',
        ],
        image: {
          src: '/images/maryann-editorial-photo.jpg',
          alt: 'A health professional holding a phone while reviewing information',
          caption: 'Use online information to prepare questions for a qualified care professional.',
        },
      },
      {
        heading: 'Turn what you find into a conversation',
        paragraphs: [
          'You do not need to arrive with a perfect summary. Bring the link or write down the phrase that confused you. You might ask: “Is this information relevant to me?”, “What should I understand about the options?”, or “Where can I read something trustworthy about this?” Clear questions help keep the conversation focused on your circumstances.',
          'If the answers still feel unclear, it is reasonable to ask for a different explanation or to check what the next step is. Understanding is part of the conversation, not a test you have to pass before you are allowed to ask for help.',
        ],
      },
    ],
  },
  {
    slug: 'building-a-rhythm-that-makes-room-for-rest',
    brand: 'maryann',
    category: 'Everyday wellbeing',
    title: 'Building a rhythm that makes room for rest',
    summary: 'A gentler routine is not a perfect schedule. It is a small, repeatable way to notice what you need and make a little room for it.',
    readingTime: '5 minute read',
    heroImage: '/images/purpose-article.jpg',
    heroAlt: 'Quiet mountain lake and forest in soft morning light',
    heroCaption: 'A change of pace can begin with something small enough to repeat.',
    note: 'This is a general wellbeing reflection, not a treatment plan or a substitute for professional care.',
    sections: [
      {
        heading: 'Trade the perfect routine for a useful one',
        paragraphs: [
          'Many routines are designed for an imaginary day: uninterrupted, predictable, and full of spare time. Real days have school runs, messages, care responsibilities, unexpected delays, and energy that changes. When a routine only works under perfect conditions, it can become another reason to feel behind.',
          'Try thinking in terms of a rhythm instead. A rhythm has a few reliable anchors but leaves room to respond to the day in front of you. It might be opening the curtains, stepping outside for a moment, or setting aside five minutes to decide what matters most before the day gets loud.',
        ],
        pullQuote: 'A helpful rhythm supports your life; it does not ask your life to perform.',
      },
      {
        heading: 'Make the smallest version easy to begin',
        paragraphs: [
          'Choose one action that feels supportive and make its first version almost effortless. If a long walk is not realistic, a short walk to the end of the street may be. If journaling feels like too much, write one line about what you want to remember. Small is not a lesser version when small is what you can return to.',
          'Attach the action to something already in your day. A quiet breath while the kettle boils, a stretch after closing your laptop, or a few minutes without a screen before bed can create a natural cue. The aim is not to optimize every moment. It is to give a good intention somewhere to land.',
        ],
        image: {
          src: '/images/health-article.jpg',
          alt: 'A calm conversation in a warm, naturally lit room',
          caption: 'Gentle changes are easier to sustain when they fit the life you already have.',
        },
      },
      {
        heading: 'Notice what helps, then adjust',
        paragraphs: [
          'After a week, ask yourself what felt restorative, what felt like another demand, and what you would change. You do not need to keep a detailed tracker. One honest observation can be enough to make the next attempt kinder and more realistic.',
          'Rest is not something you have to earn by completing an endless list. If exhaustion or distress is persistent, or you are concerned about your health, consider speaking with a qualified professional. Support can be part of a rhythm, too.',
        ],
      },
    ],
  },
  {
    slug: 'the-quiet-work-of-finding-your-edge',
    brand: 'victor',
    category: 'Personal growth',
    title: 'The quiet work of finding your edge',
    summary: 'Your edge may not arrive as a grand revelation. Often it appears in the small choices that bring your attention, values, and effort into alignment.',
    readingTime: '5 minute read',
    heroImage: '/images/victor-editorial-photo.jpg',
    heroAlt: 'Close view of a fountain pen resting on a handwritten page',
    heroCaption: 'A page, a question, and enough quiet to hear your own answer.',
    sections: [
      {
        heading: 'Look for the moments that make you more present',
        paragraphs: [
          'We tend to imagine that direction will announce itself with certainty: one brilliant idea, one perfect opportunity, one unmistakable sign. But the work of becoming more fully yourself is usually quieter. It shows up in the subjects you keep returning to, the problems you cannot stop noticing, and the effort that leaves you tired but somehow more awake.',
          'These moments are clues, not instructions. They do not prove that you have found a permanent calling. They do give you something worth paying attention to. Instead of asking only, “What am I meant to do?”, try asking, “When do I feel most engaged with the person I want to become?”',
        ],
        pullQuote: 'Your edge is less a secret to uncover than a practice to notice.',
      },
      {
        heading: 'Give curiosity somewhere to go',
        paragraphs: [
          'Write down the idea. Make the first sketch. Read the chapter. Have the conversation. Small experiments are a way to meet an interest without demanding that it become your whole identity. They turn a vague possibility into something you can learn from.',
          'Keep the experiment short enough to begin and specific enough to finish. “Explore music” is broad; “spend twenty minutes shaping one melody” has a beginning. Afterward, notice what surprised you. Did you want to continue? What felt difficult in a useful way? What would you try differently next time?',
        ],
        image: {
          src: '/images/purpose-article.jpg',
          alt: 'A quiet mountain landscape opening toward a lake',
          caption: 'You do not need the whole map to take a considered next step.',
        },
      },
      {
        heading: 'Let consistency be more important than intensity',
        paragraphs: [
          'A burst of motivation can help you start, but a small repeatable commitment is often what carries the work forward. Make an appointment with the thing you say matters, even if the appointment is brief. Protecting a little time communicates that the idea is worth meeting again.',
          'Some weeks will be interrupted. That is not evidence that the work is over. Return without making the restart dramatic. Your edge can grow through ordinary practice: showing up, paying attention, and choosing one next action that is honest for the season you are in.',
        ],
      },
    ],
  },
  {
    slug: 'purpose-is-practiced-not-stumbled-upon',
    brand: 'victor',
    category: 'Purpose & practice',
    title: 'Purpose is practiced, not stumbled upon',
    summary: 'Purpose can be less like a hidden answer and more like a direction you strengthen through attention, creative practice, and everyday choices.',
    readingTime: '6 minute read',
    heroImage: '/images/purpose-article.jpg',
    heroAlt: 'A still lake beneath a wide mountain landscape',
    heroCaption: 'Direction can emerge while you are already in motion.',
    sections: [
      {
        heading: 'Take the pressure off the word “purpose”',
        paragraphs: [
          'The word purpose can feel like a demand to find one defining mission and never question it again. That picture leaves little room for the way people actually grow. Our responsibilities change, our understanding deepens, and the things that matter to us can take new forms.',
          'A more generous starting point is to treat purpose as a direction. It is the pattern of what you care about and how you choose to show up—not a title you have to discover before you are allowed to begin. You can move toward meaning while still being uncertain about the final destination.',
        ],
        pullQuote: 'You can begin living your values before you have the perfect words for them.',
      },
      {
        heading: 'Notice what your attention keeps choosing',
        paragraphs: [
          'Pay attention to the conversations you make time for, the work you are proud to finish, and the people or ideas that make you want to contribute. These are not a scorecard. They are material for reflection.',
          'Try writing three short lists: what gives you energy, what you wish were better, and what you can offer right now. Look for overlap, even if it is modest. A small intersection can suggest a meaningful experiment: help someone learn a skill, make something useful, or devote an hour to a problem you care about.',
        ],
        image: {
          src: '/images/victor-editorial-photo.jpg',
          alt: 'A fountain pen marking a page of handwritten notes',
          caption: 'Writing can help turn a passing thought into a choice you can explore.',
        },
      },
      {
        heading: 'Build a practice you can return to',
        paragraphs: [
          'Purpose grows clearer when it has a place in your week. Choose a repeatable action that connects your values to your calendar. It might be making, learning, mentoring, listening, or giving focused attention to a project. Let it be small enough to continue when life is busy.',
          'At the end of the week, ask what felt meaningful and what you learned. You are allowed to revise your direction. The point is not to force every experience to become a lesson. It is to notice where your choices feel more like you, then make room for that again.',
        ],
      },
    ],
  },
];
