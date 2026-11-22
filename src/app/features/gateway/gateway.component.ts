import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HealthCardComponent } from '../../shared/components/health-card/health-card.component';
import { NewsletterSignupComponent } from '../../shared/components/newsletter-signup/newsletter-signup.component';

@Component({
  selector: 'app-gateway',
  standalone: true,
  imports: [RouterLink, HealthCardComponent, NewsletterSignupComponent],
  templateUrl: './gateway.component.html',
})
export class GatewayComponent {
  readonly situations = [
    {
      eyebrow: 'Start here',
      title: "I've Just Been Diagnosed",
      description: 'Understand what a diagnosis means and prepare for the conversations ahead.',
      icon: '01',
      route: '/action-plans',
    },
    {
      eyebrow: 'Everyday wellbeing',
      title: 'I Want To Improve My Health',
      description: 'Find realistic ways to build healthier habits, one step at a time.',
      icon: '02',
      route: '/action-plans/healthy-living',
    },
    {
      eyebrow: 'Care and support',
      title: "I'm Supporting Someone",
      description: 'Get practical help to prepare, communicate, and support a loved one.',
      icon: '03',
      route: '/resources',
    },
    {
      eyebrow: 'Find a topic',
      title: 'I Have A Specific Health Concern',
      description: 'Explore clear, reviewed guidance by health topic and life situation.',
      icon: '04',
      route: '/learn',
    },
  ];

  readonly actionPlans = [
    {
      eyebrow: 'New diagnosis',
      title: 'HIV First 30 Days',
      description: 'A compassionate starting point to organize questions and prepare for care conversations.',
      icon: '01',
      route: '/action-plans/hiv-first-30-days',
    },
    {
      eyebrow: 'New diagnosis',
      title: 'Hypertension Starter Plan',
      description: 'Understand key terms and prepare questions for your next healthcare appointment.',
      icon: '02',
      route: '/action-plans/hypertension-starter',
    },
    {
      eyebrow: 'New diagnosis',
      title: 'Diabetes Starter Plan',
      description: 'Get oriented, learn what to ask, and prepare for personalized support.',
      icon: '03',
      route: '/action-plans/diabetes-starter',
    },
    {
      eyebrow: 'Healthy habits',
      title: 'Healthy Living Plan',
      description: 'Choose a manageable first step and make room for progress that fits your life.',
      icon: '04',
      route: '/action-plans/healthy-living',
    },
  ];

  readonly discovery = [
    {
      eyebrow: 'Article · Hypertension',
      title: 'What to ask after a hypertension diagnosis',
      description: 'A practical guide to preparing for your next conversation with a healthcare professional.',
      icon: '↗',
      imageUrl: '/images/health-article.jpg',
      imageAlt: 'A healthcare professional speaking with a patient',
      route: '/learn/hypertension-questions',
    },
    {
      eyebrow: 'Story · Care and support',
      title: 'Preparing for a health conversation',
      description: 'An illustrative story concept about feeling prepared to ask questions and seek support.',
      icon: '↗',
      imageUrl: '/images/351.jpg',
      imageAlt: 'A patient speaking with healthcare professionals',
      route: '/stories/care-conversation',
    },
    {
      eyebrow: 'Health insight · Everyday wellbeing',
      title: 'Small steps can make a plan feel possible',
      description: 'A gentle starting point for reflecting on the health habits that matter to you.',
      icon: '↗',
      imageUrl: '/images/350.jpg',
      imageAlt: 'A medical professional reviewing health information',
      route: '/learn/small-steps',
    },
  ];
}
