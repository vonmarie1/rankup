import type { ApplicationPack } from '../types/pack';
import type { TargetItem } from '../types/rankup';
import { NO_COMPANY, siteGroup } from '../utils/jobs';

// Alex Sample is made up, and so is everything on this resume.
export function samplePack(job: TargetItem): ApplicationPack {
  const board = siteGroup(job) === 'OnlineJobs.ph';
  const steps = job.sentinelDetail?.hidden_instructions ?? [];
  return {
    targetId: job.dbId,
    fileName: 'Alex Sample - Automation Specialist Resume.pdf',
    subject: `${job.role} - Alex Sample`,
    message: `Hi ${job.company === NO_COMPANY ? 'there' : `${job.company} team`},\n\nI'm applying for the ${job.role} role.\n\nI built a lead workflow in n8n that saves each form lead to a CRM, alerts the team and sends a personal reply. If the CRM fails, the emails still go out and the alert says the lead was not saved.\n\nI'm available full-time, night shift.\n\n${board ? 'My resume: [resume link]' : 'My resume is attached.'} I'd be happy to walk you through any of my builds.\n\nAlex Sample`,
    answers: [
      { ask: 'Your rate and availability', answer: '$6 an hour. Available full-time, night shift.', kind: 'ready' },
      { ask: 'How would you approach our first workflow?', answer: 'I would start by writing down each step your team does by hand today, then automate the most repeated one first and test it with sample data before it touches real customers.', kind: 'check', byAi: true },
      ...steps.map((ask) => ({ ask, answer: 'The post asks for this, so do it before you send your application.', kind: 'todo' as const })),
    ],
    missing: ['Airtable'],
    resume: {
      name: 'Alex Sample',
      title: 'Automation Specialist: Google Sheets and AI Workflows',
      summary: 'Automation specialist who turns repetitive admin work into workflows a team can follow and maintain. Connects Google Sheets, email and CRMs using n8n, Make and Zapier. Tests and documents each build.',
      skills: [
        { label: 'Workflow automation', text: 'n8n, Make, Zapier, Google Apps Script' },
        { label: 'Business tools', text: 'Google Sheets, Microsoft Excel, HubSpot' },
        { label: 'Integrations', text: 'REST APIs, webhooks, Gmail' },
      ],
      sections: [
        { title: 'Experience', entries: [{ title: 'Automation Specialist', what: 'Example Bakery', date: 'Mar 2026 – Aug 2026', bullets: ['Mapped the manual order process, then built and tested its automation: order logging, email alerts and unpaid-order follow-ups', 'Wrote a step-by-step guide for each workflow'] }] },
        { title: 'Automation projects', entries: [
          { title: 'Lead replies', what: 'Inquiry response automation (demo)', date: 'Jul 2026', bullets: ['Saves each form inquiry to a CRM, alerts the team and sends a personal reply', 'If the CRM fails, both emails still go out and the alert says the lead was not saved'] },
          { title: 'Stock sheet', what: 'Google Forms, Sheets and Apps Script', date: '', bullets: ['Moved a small shop from paper stock counts to a shared sheet'] }] },
      ],
      education: { degree: 'B.S. Information Systems', school: 'Example University', award: 'Finalist, Example Hackathon 2025' },
    },
  };
}
