import { Component, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HealthCardComponent } from '../../shared/components/health-card/health-card.component';

interface HubCard {
  eyebrow: string;
  title: string;
  description: string;
  icon: string;
  route: string;
  anchorId?: string;
  variant?: 'situation' | 'plan' | 'content' | 'resource';
  imageUrl?: string;
  imageAlt?: string;
  actionLabel?: string;
}

interface HubPage {
  eyebrow: string;
  title: string;
  description: string;
  cards: HubCard[];
  imageUrl?: string;
  imageAlt?: string;
  sections?: { heading: string; text: string }[];
  relatedRoute?: string;
  reviewNote?: string;
}

interface ActionPlan {
  title: string;
  eyebrow: string;
  description: string;
  summary: string;
  steps: string[];
}

const ACTION_PLANS: Record<string, ActionPlan> = {
  'hiv-first-30-days': {
    title: 'HIV First 30 Days',
    eyebrow: 'New diagnosis action plan',
    description: 'A compassionate starting point to organize questions and prepare for care conversations.',
    summary: 'A planning framework for the first weeks after an HIV diagnosis. Use it at your own pace and bring questions to a qualified healthcare professional.',
    steps: [
      'Take a moment to note what you understand and what feels unclear.',
      'Prepare questions for your healthcare team and write down what you want to discuss.',
      'Identify a trusted source of support that feels safe and appropriate for you.',
      'Use the related guides to understand common terms and continue learning.',
    ],
  },
  'hypertension-starter': {
    title: 'Hypertension Starter Plan',
    eyebrow: 'New diagnosis action plan',
    description: 'Understand key terms and prepare questions for your next healthcare appointment.',
    summary: 'A practical guide to help you get oriented after a hypertension conversation and prepare for individualized guidance from your care team.',
    steps: [
      'Write down what you were told and any terms you would like explained.',
      'Prepare questions about your care and follow-up with your healthcare professional.',
      'Gather relevant information you want to bring to your next appointment.',
      'Explore reviewed explainers and return to the plan when you are ready.',
    ],
  },
  'diabetes-starter': {
    title: 'Diabetes Starter Plan',
    eyebrow: 'New diagnosis action plan',
    description: 'Get oriented, learn what to ask, and prepare for personalized support.',
    summary: 'A starting framework for understanding a new diabetes diagnosis and preparing for conversations tailored to your needs.',
    steps: [
      'Note what you already know and the questions you want answered.',
      'Prepare for a conversation with your healthcare professional or diabetes care team.',
      'Ask which learning and support resources are appropriate for your situation.',
      'Use the linked explainers to understand common terms at your own pace.',
    ],
  },
  'healthy-living': {
    title: 'Healthy Living Plan',
    eyebrow: 'Everyday wellbeing action plan',
    description: 'Choose a manageable first step and make room for progress that fits your life.',
    summary: 'A non-diagnostic reflection framework to help you choose a realistic wellbeing focus and identify support that may help.',
    steps: [
      'Reflect on what matters most to your wellbeing right now.',
      'Choose one small, realistic action that feels manageable.',
      'Think about what could support you and what might get in the way.',
      'Check in with yourself and adjust your next step without judgment.',
    ],
  },
};

const CONTENT_DETAILS: Record<string, HubPage> = {
  'hypertension-questions': {
    eyebrow: 'Article preview · Hypertension',
    title: 'What to ask after a hypertension diagnosis',
    description: 'A practical editorial preview about preparing for a conversation with a healthcare professional.',
    cards: [],
    sections: [
      {
        heading: 'Start with what you want to understand',
        text: 'Write down the words or parts of your diagnosis that feel unclear. A qualified healthcare professional can explain what they mean for your individual situation.',
      },
      {
        heading: 'Prepare questions for your appointment',
        text: 'Consider noting what you would like to ask, what follow-up is planned, and where you can find reliable information after the appointment.',
      },
    ],
    relatedRoute: '/action-plans/hypertension-starter',
    reviewNote: 'This is placeholder educational content and requires medical review before publication.',
  },
  'diabetes-diagnosis': {
    eyebrow: 'Health insight preview · Diabetes',
    title: 'Understanding a new diabetes diagnosis',
    description: 'A plain-language editorial preview about finding clear information and preparing for personalized care.',
    cards: [],
    sections: [
      {
        heading: 'Give yourself time to get oriented',
        text: 'It is common to have questions after a diagnosis. Note what you understand, what you would like explained, and which questions matter most to you.',
      },
      {
        heading: 'Use guidance to prepare—not to self-diagnose',
        text: 'General information can help you prepare for a conversation, but your healthcare professional is the right person to discuss your individual care.',
      },
    ],
    relatedRoute: '/action-plans/diabetes-starter',
    reviewNote: 'This is placeholder educational content and requires medical review before publication.',
  },
  'small-steps': {
    eyebrow: 'Article preview · Healthy living',
    title: 'Small steps toward a healthier routine',
    description: 'A supportive editorial preview about choosing a realistic wellbeing focus.',
    cards: [],
    sections: [
      {
        heading: 'Choose a focus that matters to you',
        text: 'A useful starting point is one change that feels personally meaningful and manageable in your current circumstances.',
      },
      {
        heading: 'Make room to adjust',
        text: 'Notice what helps and what gets in the way. A plan can be adapted to fit your life; progress does not need to look the same for everyone.',
      },
    ],
    relatedRoute: '/action-plans/healthy-living',
    reviewNote: 'This is general wellbeing content, not individualized medical advice.',
  },
  'care-conversation': {
    eyebrow: 'Story concept · Care and support',
    title: 'Preparing for a health conversation',
    description: 'A proposed story theme about preparing questions and finding support.',
    cards: [],
    sections: [
      {
        heading: 'A story concept, not a personal account',
        text: 'This preview describes a future story theme. It does not represent a real person or a verified health outcome.',
      },
      {
        heading: 'Stories will be shared with permission',
        text: 'Any first-person health story published here will require informed permission, careful privacy review, and a clear separation between lived experience and medical evidence.',
      },
    ],
    relatedRoute: '/guidance',
    reviewNote: 'No personal story is being represented on this preview page.',
  },
};

const GUIDANCE_CARDS: HubCard[] = [
  {
    eyebrow: 'New diagnosis',
    title: "I've Just Been Diagnosed",
    description: 'Find plain-language guidance and preparation tools for a new diagnosis.',
    icon: '01',
    anchorId: 'new-diagnosis',
    route: '/action-plans',
    variant: 'situation',
    actionLabel: 'Explore diagnosis plans',
  },
  {
    eyebrow: 'Everyday wellbeing',
    title: 'I Want To Improve My Health',
    description: 'Explore realistic ways to build healthier habits and find a next step.',
    icon: '02',
    anchorId: 'healthy-living',
    route: '/action-plans/healthy-living',
    variant: 'situation',
    actionLabel: 'Explore the plan',
  },
  {
    eyebrow: 'Care and support',
    title: "I'm Supporting Someone",
    description: 'Get practical resources to prepare for conversations and support a loved one.',
    icon: '03',
    anchorId: 'caregiver-support',
    route: '/resources',
    variant: 'situation',
    actionLabel: 'Find caregiver resources',
  },
  {
    eyebrow: 'Find a topic',
    title: 'I Have A Specific Health Concern',
    description: 'Browse health explainers and discover related guidance.',
    icon: '04',
    anchorId: 'health-concerns',
    route: '/learn',
    variant: 'situation',
    actionLabel: 'Explore health topics',
  },
];

const PAGES: Record<string, HubPage> = {
  guidance: {
    eyebrow: 'Health guidance',
    title: 'Start with what you’re dealing with.',
    description: 'Choose a situation to find clear information, practical preparation tools, and an appropriate next step.',
    cards: GUIDANCE_CARDS,
  },
  'action-plans': {
    eyebrow: 'From understanding to action',
    title: 'Action Plans',
    description: 'Structured, practical guidance to help you prepare questions, organize your next steps, and continue at your own pace.',
    cards: Object.entries(ACTION_PLANS).map(([slug, plan]) => ({
      eyebrow: plan.eyebrow,
      title: plan.title,
      description: plan.description,
      icon: '→',
      route: `/action-plans/${slug}`,
      variant: 'plan',
      actionLabel: 'View plan',
    })),
  },
  learn: {
    eyebrow: 'Discovery and understanding',
    title: 'Learn about the questions on your mind.',
    description: 'Clear health explainers and practical insights, connected to guidance for what you can do next.',
    cards: [
      {
        eyebrow: 'Article · Hypertension',
        title: 'What to ask after a hypertension diagnosis',
        description: 'An editorial preview about preparing questions for a healthcare conversation.',
        icon: '↗',
        anchorId: 'hypertension-questions',
        route: '/learn/hypertension-questions',
        variant: 'content',
        imageUrl: '/images/health-article.jpg',
        imageAlt: 'A healthcare professional speaking with a patient',
        actionLabel: 'Related starter plan',
      },
      {
        eyebrow: 'Health insight · Diabetes',
        title: 'Understanding a new diabetes diagnosis',
        description: 'An editorial preview about finding clear, reliable information after a diagnosis.',
        icon: '↗',
        anchorId: 'diabetes-diagnosis',
        route: '/learn/diabetes-diagnosis',
        variant: 'content',
        imageUrl: '/images/health-article.jpg',
        imageAlt: 'Medical professional reviewing health information',
        actionLabel: 'Related starter plan',
      },
      {
        eyebrow: 'Article · Healthy living',
        title: 'Small steps toward a healthier routine',
        description: 'An editorial preview about choosing a realistic wellbeing focus.',
        icon: '↗',
        anchorId: 'small-steps',
        route: '/learn/small-steps',
        variant: 'content',
        imageUrl: '/images/dr-maryann.jpg',
        imageAlt: 'Medical professional reviewing health information',
        actionLabel: 'Related action plan',
      },
    ],
  },
  stories: {
    eyebrow: 'Stories and perspectives',
    title: 'Health journeys are human journeys.',
    description: 'Personal experiences can help people feel seen. Stories are shared with permission and do not replace medical evidence or individual care.',
    cards: [
      {
        eyebrow: 'Story · Care and support',
        title: 'Preparing for a health conversation',
        description: 'An illustrative story concept about feeling prepared to ask questions and seek support.',
        icon: '↗',
        anchorId: 'care-conversation',
        route: '/stories/care-conversation',
        variant: 'content',
        imageUrl: '/images/maryann-and-other-doctors.jpg',
        imageAlt: 'A patient speaking with healthcare professionals',
        actionLabel: 'Explore guidance',
      },
      {
        eyebrow: 'Story concept · Beyond the diagnosis',
        title: 'Finding support beyond a diagnosis',
        description: 'An illustrative concept for a future permissioned story; no personal account is represented.',
        icon: '↗',
        route: '/book/beyond-the-diagnosis',
        variant: 'content',
        imageUrl: '/images/dr-maryann.jpg',
        imageAlt: 'Medical professional sharing health information',
        actionLabel: 'Explore the book',
      },
    ],
  },
  resources: {
    eyebrow: 'Practical resources',
    title: 'Tools to help you prepare and take action.',
    description: 'Explore simple, accessible resources that support better health conversations and clearer next steps.',
    cards: [
      {
        eyebrow: 'Preparation guide',
        title: 'Questions for your next appointment',
        description: 'A practical prompt sheet to help organize what you want to ask a healthcare professional.',
        icon: '↗',
        route: '/action-plans',
        variant: 'resource',
        actionLabel: 'Find a related plan',
      },
      {
        eyebrow: 'Caregiver support',
        title: 'Preparing to support someone',
        description: 'Prompts for organizing questions and preparing for a supportive health conversation.',
        icon: '↗',
        route: '/guidance',
        variant: 'resource',
        imageUrl: '/images/maryann-and-other-doctors.jpg',
        imageAlt: 'Healthcare professionals preparing to support a patient',
        actionLabel: 'Explore caregiver guidance',
      },
      {
        eyebrow: 'Book',
        title: 'Beyond The Diagnosis',
        description: 'Explore Dr. Maryann Lawani’s book as a supporting resource alongside health guidance.',
        icon: '↗',
        route: '/book/beyond-the-diagnosis',
        variant: 'resource',
        actionLabel: 'Book information',
      },
    ],
  },
  about: {
    eyebrow: 'About MarvicSpringville',
    title: 'A clearer way through health information.',
    description: 'MarvicSpringville brings trusted health guidance, practical resources, and digital tools together to help people understand their options and take the next right step.',
    cards: [
      {
        eyebrow: 'Our approach',
        title: 'Medical expertise',
        description: 'Clinical perspective helps shape clear, thoughtful guidance for real health questions.',
        icon: '✓',
        route: '/guidance',
        variant: 'resource',
        actionLabel: 'Explore guidance',
      },
      {
        eyebrow: 'Our standard',
        title: 'Reviewed information',
        description: 'Applicable content identifies its reviewer, sources, review date, and scope when confirmed.',
        icon: '✓',
        route: '/learn',
        variant: 'resource',
        actionLabel: 'Explore Learn',
      },
      {
        eyebrow: 'Our purpose',
        title: 'From confusion to action',
        description: 'The experience is built around health situations and useful next steps—not choosing a founder.',
        icon: '✓',
        route: '/action-plans',
        variant: 'resource',
        actionLabel: 'Explore Action Plans',
      },
    ],
    imageUrl: '/images/dr-maryann.jpg',
    imageAlt: 'Medical professional reviewing health information',
  },
  book: {
    eyebrow: 'A supporting resource',
    title: 'Beyond The Diagnosis',
    description: 'By Dr. Maryann Lawani. Explore the book as a companion resource alongside freely accessible health guidance and practical next steps.',
    cards: [],
  },
  contact: {
    eyebrow: 'Contact MarvicSpringville',
    title: 'Get in touch.',
    description: 'Use the form below as a planning placeholder. Publication of a monitored contact channel will require a verified contact address and response process.',
    cards: [
      {
        eyebrow: 'General questions',
        title: 'Platform and content',
        description: 'For questions about the Health Navigation Platform, editorial standards, or available resources.',
        icon: '01',
        route: '/about',
        variant: 'resource',
        actionLabel: 'Explore About',
      },
      {
        eyebrow: 'Health guidance',
        title: 'Find the right next step',
        description: 'Explore health situations and practical Action Plans without creating an account.',
        icon: '02',
        route: '/guidance',
        variant: 'resource',
        actionLabel: 'Find guidance',
      },
    ],
  },
  privacy: {
    eyebrow: 'Privacy',
    title: 'Privacy and consent.',
    description: 'MarvicSpringville is intended to minimize sensitive health data collection. This page is a placeholder until a final privacy notice and retention policy are approved.',
    cards: [
      {
        eyebrow: 'Data collected',
        title: 'Information stays limited',
        description: 'Optional newsletter preferences are currently stored only in this browser unless a newsletter service is connected.',
        icon: '01',
        route: '/resources',
        variant: 'resource',
        actionLabel: 'Explore resources',
      },
      {
        eyebrow: 'Your choice',
        title: 'Consent and control',
        description: 'Do not submit sensitive health information through newsletter forms or prototype content.',
        icon: '02',
        route: '/guidance',
        variant: 'resource',
        actionLabel: 'Find guidance',
      },
    ],
  },
  disclaimer: {
    eyebrow: 'Medical information disclaimer',
    title: 'Understand the limits of this guidance.',
    description: 'MarvicSpringville provides general health education and preparation resources. It does not diagnose, prescribe, or replace individualized care.',
    cards: [
      {
        eyebrow: 'Seek professional care',
        title: 'Speak with a qualified healthcare professional',
        description: 'Use this platform to prepare questions and understand options, not to make treatment decisions independently.',
        icon: '01',
        route: '/guidance',
        variant: 'resource',
        actionLabel: 'Browse guidance',
      },
      {
        eyebrow: 'Urgent concerns',
        title: 'Use appropriate local emergency support',
        description: 'Emergency contacts and urgent-care information must be verified for the visitor’s location before publication.',
        icon: '02',
        route: '/resources',
        variant: 'resource',
        actionLabel: 'Explore resources',
      },
    ],
  },
};

@Component({
  selector: 'app-health-hub',
  standalone: true,
  imports: [RouterLink, HealthCardComponent],
  templateUrl: './health-hub.component.html',
  styleUrl: './health-hub.component.scss',
})
export class HealthHubComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly hubKey = this.route.snapshot.data['hub'] as string;
  readonly slug = this.route.snapshot.paramMap.get('slug');
  readonly planSlug = this.hubKey === 'plan-detail' ? this.slug : null;
  readonly plan = this.planSlug ? ACTION_PLANS[this.planSlug] ?? null : null;
  readonly contentDetail = this.slug && ['learn', 'stories'].includes(this.hubKey)
    ? CONTENT_DETAILS[this.slug] ?? null
    : null;
  readonly page: HubPage = this.plan
    ? {
        eyebrow: this.plan.eyebrow,
        title: this.plan.title,
        description: this.plan.description,
        cards: [],
      }
    : this.contentDetail ?? PAGES[this.hubKey] ?? PAGES['guidance'];

  constructor() {
    if (this.planSlug && !this.plan) {
      void this.router.navigateByUrl('/action-plans');
    } else if (this.slug && ['learn', 'stories'].includes(this.hubKey) && !this.contentDetail) {
      void this.router.navigateByUrl(`/${this.hubKey}`);
    }
  }
}
