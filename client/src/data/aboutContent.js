export const aboutContent = {
  en: {
    metaTitle: 'About Us - Evakee',
    metaDescription: 'Evakee Branding Studio. We architect clear, intentional brands that align how a business is seen with what it truly is, so scaling feels natural.',
    heroTag: 'ABOUT US',
    introLines: [
      "At Evakee, we don't believe most brands have a design problem.",
      "They have a perception problem.",
      "The product is good, but the brand doesn't reflect it. And that's what holds growth back.",
      "We help businesses fix that.",
      "So their brand finally matches what they've built, and scaling feels natural."
    ],
    taglines: [
      'Evakee Branding Studio',
      'Be The Brand'
    ],
    statementLabel: 'ABOUT',
    statement: 'Most businesses do not have a design problem but a perception problem. When the brand does not reflect the quality of what is built, growth slows down. Evakee helps align how a business is seen with what it truly is, so scaling feels natural.',
    stats: [
      { figure: '12+', label: 'Years Experience' },
      { figure: '25K+', label: 'Completed Projects' },
      { figure: '110+', label: 'Award Winning' },
      { figure: '4M+', label: 'Satisfied Clients' }
    ],
    valuesSectionTitle: 'OUR VALUES',
    valuesIntro: 'Everything we do is built around clarity, intent, and long term thinking. Not just how a brand looks, but how it performs.',
    values: [
      {
        numeral: 'I',
        title: 'Clarity',
        body: 'Every decision is made with purpose, so the brand feels clear, structured, and easy to trust.'
      },
      {
        numeral: 'II',
        title: 'Intent',
        body: 'Nothing is random. Every element is designed to support how the brand is perceived and how it grows.'
      },
      {
        numeral: 'III',
        title: 'Long Term Thinking',
        body: 'We build brands that hold up over time, not just something that looks good today.'
      }
    ],
    processSectionTitle: 'OUR PROCESS',
    processHeading: 'Refined Process, Efficient Flow',
    processSteps: [
      {
        numeral: 'I',
        title: 'Discovery',
        description: 'Understanding where the brand stands and what is holding it back from scaling.'
      },
      {
        numeral: 'II',
        title: 'Strategy',
        description: 'Defining clear positioning and how the brand should be perceived.'
      },
      {
        numeral: 'III',
        title: 'Direction',
        description: 'Translating strategy into a clear visual and conceptual path.'
      },
      {
        numeral: 'IV',
        title: 'Development',
        description: 'Building a consistent identity that works across all touchpoints.'
      },
      {
        numeral: 'V',
        title: 'Refinement',
        description: 'Improving and aligning details so everything feels intentional.'
      },
      {
        numeral: 'VI',
        title: 'Final Delivery',
        description: 'Delivering a brand system ready to be used with confidence.'
      }
    ],
    faqSectionTitle: 'FAQ',
    faqHeading: 'Frequent Queries, Quick Fixes',
    faqIntro: 'Whether you have specific questions or need general information, our FAQ section is here to help. From details about our services to guidance on choosing the right plan',
    faqs: [
      {
        numeral: 'I',
        question: 'What services does Evakee offer?',
        answer: 'Evakee focuses on brand identity development, visual identity systems, and logo design. Our work helps businesses build clear, credible brands that stand out in competitive markets.'
      },
      {
        numeral: 'II',
        question: 'Who do you typically work with?',
        answer: 'We primarily collaborate with founders, startups, and growing businesses that are looking to strengthen their brand identity and improve how their brand is perceived in the market.'
      },
      {
        numeral: 'III',
        question: 'What is the typical project timeline?',
        answer: 'Most brand identity projects take between 2-4 weeks, depending on the scope and complexity of the work.'
      },
      {
        numeral: 'IV',
        question: 'How much does branding cost?',
        answer: 'Project costs vary depending on the scope of work. Logo design, visual identity systems, and full brand identity development are priced based on the needs of each project.'
      },
      {
        numeral: 'V',
        question: 'Do you offer packaging or website design?',
        answer: 'Yes. While our primary focus is brand identity, we also support packaging and website design as extensions of the brand system when needed.'
      },
      {
        numeral: 'VI',
        question: 'Do you offer revisions?',
        answer: 'Yes. We include revision rounds during the design process to ensure the final identity aligns with your brand vision.'
      }
    ],
    closing: {
      heading: "Ready to align your brand's perception?",
      ctaText: "Let's Connect"
    }
  },
  // IT falls back to EN as per instructions
  it: null
};

export function getAboutContent(lang = 'en') {
  return aboutContent[lang] || aboutContent.en;
}
