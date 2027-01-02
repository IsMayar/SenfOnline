// Approved English reference copy. Policy content is draft only.
export const policies = [
  {
    "slug": "privacy-policy",
    "title": "Privacy policy",
    "description": "How SenfOnline intends to handle personal information.",
    "sections": [
      {
        "title": "Information we collect",
        "body": "Draft section for account details, learner information, teacher applications and class-related data. The final list must reflect the implemented platform."
      },
      {
        "title": "How information is used",
        "body": "Draft section for authentication, class delivery, support, security and payment-related processing."
      },
      {
        "title": "Live class recordings",
        "body": "Optional recordings require appropriate consent. Sharing, access duration and deletion rules must be finalized."
      },
      {
        "title": "Children and guardians",
        "body": "Age thresholds, guardian consent, learner privacy controls and regional requirements remain to be finalized."
      },
      {
        "title": "Data rights and retention",
        "body": "Final retention periods, access requests, deletion process, cookies and contact details require review."
      }
    ]
  },
  {
    "slug": "terms-of-service",
    "title": "Terms of service",
    "description": "Platform rules for students and teachers.",
    "sections": [
      {
        "title": "Accounts and eligibility",
        "body": "Draft section covering account registration, eligible users, guardian requirements and account responsibilities."
      },
      {
        "title": "Live lessons and courses",
        "body": "Private and group classes are delivered live. A teacher may share eligible session recordings with consent."
      },
      {
        "title": "Teacher approval and conduct",
        "body": "Teacher application review and admin approval are required before publishing classes."
      },
      {
        "title": "Purchases and commission",
        "body": "The approved platform commission is 15% per purchase. Billing, payment processing and payout conditions remain pending."
      },
      {
        "title": "Cancellations, disputes and changes",
        "body": "Final cancellation terms, refund eligibility, disputes, applicable jurisdiction and policy updates require review."
      }
    ]
  },
  {
    "slug": "community-guidelines",
    "title": "Community guidelines",
    "description": "Expectations for a respectful and safe learning environment.",
    "sections": [
      {
        "title": "Respect everyone",
        "body": "Proposed: communicate respectfully and avoid harassment, discrimination, threats or abusive behavior."
      },
      {
        "title": "Protect personal information",
        "body": "Proposed: do not share private contact details, passwords, payment data or other learners’ information."
      },
      {
        "title": "Teach and learn responsibly",
        "body": "Proposed: use accurate teaching profiles, appropriate materials and honest course descriptions."
      },
      {
        "title": "Record with consent",
        "body": "Optional live session recordings are permitted only with appropriate consent and shared with eligible students."
      },
      {
        "title": "Report a concern",
        "body": "Proposed: use platform reporting or contact support about safety concerns. Review and enforcement procedures must be finalized."
      }
    ]
  },
  {
    "slug": "cancellation-refunds",
    "title": "Cancellation & refunds",
    "description": "Information about cancellations, rescheduling and refunds.",
    "sections": [
      {
        "title": "Student cancellations",
        "body": "Draft section: notice periods, eligibility and cancellation rules have not been decided."
      },
      {
        "title": "Teacher cancellations",
        "body": "Draft section: teacher cancellation, rescheduling and affected student remedies require final rules."
      },
      {
        "title": "Refund eligibility",
        "body": "Draft section: refund amounts, timing and class-specific conditions remain pending."
      },
      {
        "title": "Payment channels",
        "body": "Local Afghan payment integration, international payment availability and Apple/Google billing decisions remain pending."
      },
      {
        "title": "Request help",
        "body": "Contact support for questions. Final refund request workflow and processing times will be confirmed before launch."
      }
    ]
  }
] as const;
export const faqItems = [
  {
    "question": "Do I need an account to browse?",
    "answer": "No. You can explore teachers and courses as a guest. Sign in or register when booking, enrolling or applying to teach.",
    "topics": [
      "students",
      "teachers"
    ]
  },
  {
    "question": "What types of classes are available?",
    "answer": "SenfOnline offers live private lessons and live group courses.",
    "topics": [
      "students",
      "teachers"
    ]
  },
  {
    "question": "Can teachers upload recorded courses?",
    "answer": "No. Teachers can optionally record live sessions with appropriate consent and share eligible replays with enrolled students.",
    "topics": [
      "teachers",
      "students"
    ]
  },
  {
    "question": "What languages are supported?",
    "answer": "Teaching is unrestricted by language. The interface supports English, Dari, Pashto and Arabic.",
    "topics": [
      "students",
      "teachers"
    ]
  },
  {
    "question": "How do teachers get approved?",
    "answer": "Teacher applicants submit a profile and relevant background information. Admin approval is required before publishing classes.",
    "topics": [
      "teachers"
    ]
  },
  {
    "question": "How much commission does SenfOnline charge?",
    "answer": "The approved platform commission is 15% per purchase, before other applicable adjustments.",
    "topics": [
      "teachers",
      "payments"
    ]
  },
  {
    "question": "What payment methods and refunds are available?",
    "answer": "Local and international payment availability, mobile billing and refund rules are still being finalized before launch.",
    "topics": [
      "payments"
    ]
  },
  {
    "question": "Will students receive certificates?",
    "answer": "Certificates are planned for a later release.",
    "topics": [
      "students"
    ]
  }
] as const;
export const helpTopics = [
  {
    "slug": "accounts",
    "title": "Accounts & profile",
    "description": "Registration, verification and password recovery."
  },
  {
    "slug": "learning",
    "title": "Learning & booking",
    "description": "Find teachers, enroll and manage your classes."
  },
  {
    "slug": "classroom",
    "title": "Live classroom",
    "description": "Join sessions, audio, video and connection help."
  },
  {
    "slug": "teaching",
    "title": "Teaching & approval",
    "description": "Teacher applications and publishing a live class."
  },
  {
    "slug": "payments",
    "title": "Payments & refunds",
    "description": "Payment questions and upcoming policy details."
  },
  {
    "slug": "safety",
    "title": "Safety & privacy",
    "description": "Reporting concerns and protecting account information."
  }
] as const;
export const draftNotice = 'DRAFT — layout and proposed content only. Not a final policy; legal and operational review required.';
export function sectionId(title:string) { return title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/-$/,''); }
export const articles = [
 { slug:'join-a-live-class', topic:'classroom', title:'Join a live class', linkTitle:'How to join a live class', description:'A quick guide for students.', heading:'Before your session', introduction:'Check your class schedule and time zone. Use a supported device with a stable internet connection.', stepsHeading:'Joining your class', steps:[['Sign in','Open SenfOnline and sign in to the account used to book or enroll.'],['Open your schedule','Find the upcoming class in your student area.'],['Join the session','When the session is available, select Join class and follow the audio and camera prompts.']], notice:'If the join button is unavailable or you have a connection issue, contact support.' },
 { slug:'verify-your-email', topic:'accounts', title:'Verify your email', linkTitle:'How to verify your email', description:'Confirm your account email address.', heading:'Before you begin', introduction:'Use the email address registered with SenfOnline.', stepsHeading:'Verifying your email', steps:[['Check your inbox','Find the verification email.'],['Enter the token','Copy the complete token into the verification form.'],['Sign in','After verification, return to sign in.']], notice:'If you do not receive a token, request another verification email.' },
 { slug:'teacher-applications', topic:'teaching', title:'Teacher applications', linkTitle:'How teacher applications work', description:'A guide to applying to teach.', heading:'Before applying', introduction:'Teacher approval is required before publishing classes.', stepsHeading:'Application process', steps:[['Create an account','Register and verify your email.'],['Complete your application','Provide your teaching background and subjects.'],['Await review','An administrator reviews your application.']], notice:'Real teacher applications are not open during protected testing.' },
 { slug:'audio-microphone', topic:'classroom', title:'Audio & microphone', linkTitle:'Audio & microphone', description:'Prepare your audio for live classes.', heading:'Check your audio', introduction:'Make sure your device recognizes your microphone and speakers.', stepsHeading:'Troubleshooting audio', steps:[['Check permissions','Allow microphone access in your browser or device settings.'],['Select your device','Choose the correct microphone and speakers.'],['Test your audio','Check that sound is working before class.']], notice:'Contact support if the problem persists.' },
 { slug:'camera-connection', topic:'classroom', title:'Camera & connection', linkTitle:'Camera & connection', description:'Prepare for a stable live session.', heading:'Check your connection', introduction:'Use a supported device and a stable connection.', stepsHeading:'Troubleshooting', steps:[['Check camera permissions','Allow access only when needed.'],['Check your connection','Move to a stable network.'],['Reconnect','Try joining again if the session disconnects.']], notice:'Contact support if the problem persists.' },
 { slug:'session-recordings', topic:'classroom', title:'Session recordings', linkTitle:'Session recordings', description:'Learn about optional live session replays.', heading:'Recording with consent', introduction:'Only eligible live sessions may be recorded with appropriate consent.', stepsHeading:'Accessing recordings', steps:[['Check eligibility','The teacher may share eligible recordings with enrolled students.'],['Respect privacy','Do not distribute recordings without authorization.']], notice:'Recording access and retention rules remain pending.' }
] as const;
