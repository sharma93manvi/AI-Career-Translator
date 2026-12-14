/** Sample personas: all fictional people, clearly labeled, safe to demo publicly.
 * Employer names marked (fictional) are invented. Infosys is a real company, used only as a
 * familiar example of an employer that needs context. */
import type { Country } from "./schemas";

export type Persona = {
  id: string;
  name: string;
  role: string;
  from: string;
  country: Country;
  initials: string;
  resume: string;
  jobDescription: string;
};

export const PERSONAS: Persona[] = [
  {
    "id": "arjun",
    "name": "Arjun Mehta",
    "role": "IT services engineer",
    "from": "India",
    "country": "Canada",
    "initials": "AM",
    "resume": "ARJUN MEHTA (SAMPLE - fictional person)\nPune, Maharashtra | arjun.sample@example.com\nDate of Birth: 14-03-1994 | Marital Status: Single\n\nPROFESSIONAL EXPERIENCE\n\nTechnology Analyst - Infosys Limited, Pune (Jul 2019 - Present)\n- Worked in ODC for a US-based retail banking client under onsite-offshore model.\n- Handled BAU support and CRs for the client's payments platform (Java, Spring Boot, Oracle).\n- Conducted KT sessions for new joiners and prepared RCA documents for P1/P2 tickets.\n- Automated manual reconciliation of settlement files using Python scripts, reducing effort from 6 hours to 40 minutes per day.\n- Received Insta Award twice for on-time delivery during peak release.\n\nSystems Engineer - Infosys Limited, Mysuru / Pune (Jan 2017 - Jun 2019)\n- Completed Generic training at Mysore DC in Java stream.\n- Part of a 12-member team maintaining Autosys batch jobs for a UK insurance client.\n- Fixed defects raised in SIT and UAT and supported monthly releases.\n\nEDUCATION\nB.E. in Computer Science and Engineering, Visvesvaraya Technological University (VTU), 2016\nFirst Class with Distinction (CGPA 7.8/10)\n\nCERTIFICATIONS\nAWS Certified Cloud Practitioner (2023)\n",
    "jobDescription": "Software Developer II - Payments (Toronto, ON, hybrid)\nWe're looking for a developer to build and support services on our payments platform.\n- 3+ years building backend services in Java and Spring Boot\n- Experience with production support, incident management, and root cause analysis\n- Automation mindset: scripting in Python or similar to remove manual work\n- Familiarity with relational databases (Oracle, PostgreSQL)\n- Experience with CI/CD, Docker, Kubernetes\n- Agile/Scrum team experience\n- Nice to have: AWS, financial services domain knowledge\n"
  },
  {
    "id": "chiamaka",
    "name": "Chiamaka Okafor",
    "role": "Accounting graduate",
    "from": "Nigeria",
    "country": "Canada",
    "initials": "CO",
    "resume": "CHIAMAKA OKAFOR (SAMPLE - fictional person)\nLagos, Nigeria | chiamaka.sample@example.com\nState of Origin: Anambra | Date of Birth: 02/11/1998\n\nWORK EXPERIENCE\n\nAudit Semi-Senior - Adebayo, Nwosu & Co. (Chartered Accountants) (fictional firm), Lagos (Mar 2023 - Present)\n- Participated in statutory audit of 6 clients in manufacturing and FMCG sectors.\n- Prepared working papers, performed vouching and casting of ledgers.\n- Assisted in IFRS conversion for a mid-sized client.\n- Handled PAYE and WHT computations and filings for 4 clients.\n\nYouth Corps Member (NYSC Primary Assignment) - Lagos State Internal Revenue Service (Mar 2022 - Feb 2023)\n- Assisted tax officers in reviewing returns of SMEs.\n- Supported taxpayer enlightenment campaigns.\n\nIndustrial Trainee (SIWES) - Mainland Microfinance Bank (fictional), Enugu (Jun 2019 - Nov 2019)\n- Posted transactions and did daily balancing of teller cash.\n\nEDUCATION\nB.Sc. Accounting, University of Nigeria, Nsukka (2021) - Second Class Upper Division\n\nPROFESSIONAL QUALIFICATIONS\nAssociate Chartered Accountant (ACA), Institute of Chartered Accountants of Nigeria (ICAN), 2023\n",
    "jobDescription": "Staff Accountant, Assurance (Calgary, AB)\nJoin our assurance team supporting audits for private company clients.\n- Degree in accounting; working toward or holding a CPA designation\n- Experience preparing audit working papers and testing controls\n- Knowledge of IFRS and ASPE\n- Experience with payroll and sales tax filings\n- Strong Excel skills; experience with CaseWare an asset\n- Client service and communication skills\n"
  },
  {
    "id": "rafael",
    "name": "Rafael Souza",
    "role": "Marketing professional",
    "from": "Brazil",
    "country": "United States",
    "initials": "RS",
    "resume": "RAFAEL SOUZA (SAMPLE - fictional person)\nSao Paulo, Brazil | rafael.sample@example.com\n\nEXPERIENCE\n\nCoordenador de Marketing Digital - Vitta Cosmeticos (fictional), Sao Paulo (Feb 2024 - Present)\n- Coordinate digital campaigns for 3 product lines with an agency and freelancers.\n- Manage monthly media budget (verba) of R$ 80 mil across Meta Ads and Google Ads.\n- Responsible for endomarketing actions for 400 employees.\n\nAnalista de Marketing Pleno - Grupo Aurora Varejo (fictional), Sao Paulo (Mar 2020 - Jan 2024)\n- Led Black Friday campaign that increased e-commerce sales.\n- Created content calendar for Instagram and TikTok; grew followers from 20k to 95k.\n- Built weekly performance reports in Google Data Studio.\n\nEstagiario de Marketing - Grupo Aurora Varejo (fictional) (2018 - 2020)\n- Supported trade marketing and PDV materials for 30 stores.\n\nEDUCATION\nBacharel em Comunicacao Social - Publicidade e Propaganda, ESPM (2019)\nMBA em Marketing Digital, FGV (2022)\n",
    "jobDescription": "Digital Marketing Manager (Remote, US)\nOwn paid social and search for a growing DTC beauty brand.\n- 4+ years in digital/performance marketing\n- Hands-on with Meta Ads and Google Ads; budget ownership\n- Content strategy for Instagram and TikTok; community growth\n- Analytics and reporting (Looker Studio, GA4)\n- Managing agencies and freelancers\n- Experience with retail or CPG brands\n- Bilingual English/Portuguese or Spanish a plus\n"
  }
];

/** Fixed text, kept out of the model's hands so it never drifts into advice. */
export const CREDENTIAL_POINTERS: Record<Country, string> = {
  "Canada": "Options to research, not advice: credential evaluation services can assess how an international degree compares to Canadian education (World Education Services (WES) and the International Credential Assessment Service of Canada (ICAS) are two examples). For regulated professions such as accounting, engineering, or nursing, the provincial regulator or professional body sets its own recognition process. Which option fits depends on why you need it, so check with the employer, school, or body that will receive it.",
  "United States": "Options to research, not advice: credential evaluation services can assess how an international degree compares to US education. Members of NACES (for example WES and ECE) and AICE are two places to start. For licensed professions such as accounting (state boards of accountancy and NASBA) or engineering, the state licensing board sets its own requirements. Which option fits depends on why you need it, so check with the employer, school, or board that will receive it."
};
