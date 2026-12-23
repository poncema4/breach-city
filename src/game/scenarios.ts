import type { Scenario, ScenarioId } from './types';

export const SCENARIOS: Scenario[] = [
  {
    id: 'invoice', title: 'The invoice', realCase: 'hse-2021', entry: 'fin-03', targets: ['dc', 'backup', 'files'],
    hook: 'One clerk opens one invoice, and by nightfall every screen in the company could be black.',
    briefing: {
      attacker: 'You work for a ransomware gang. Orlo Freight pays its bills by email, so an email is where you start. One laptop is never the prize. It is the first step toward the server that rules them all.',
      defender: 'It is Monday at Orlo Freight. A gang that locks companies out of their own computers is sending fake invoices to firms like yours. Someone here will open one. What happens next is up to you.',
    },
    goal: {
      attacker: 'Encrypt the company from the domain controller. First destroy the backups, or steal company files to hold over them.',
      defender: 'Find the intruder and push them out before the servers and the backups are lost. Keep the company working.',
    },
  },
  {
    id: 'forgotten-login', title: 'The forgotten login', realCase: 'colonial-2021', entry: 'vpn', targets: ['erp-db', 'dc', 'patch'],
    hook: 'A contractor left two years ago. His password still works, and it is for sale.',
    briefing: {
      attacker: 'You found a contractor login in a pile of leaked passwords. He used the same one everywhere. Orlo Freight never closed his account, so you can walk in through the front gate.',
      defender: 'Old accounts pile up in every company. Somewhere in yours is a login that nobody uses and nobody closed. Tonight somebody is going to try it.',
    },
    goal: {
      attacker: 'Steal the orders database, then encrypt the company.',
      defender: 'Keep the orders database inside the city, and stop the intruder before they can lock the company.',
    },
  },
  {
    id: 'trusted-update', title: 'The trusted update', realCase: 'solarwinds-2020', entry: 'partner', targets: ['dc', 'mail', 'files'],
    hook: 'The update is signed, the supplier is real, and the danger is already inside the box.',
    briefing: {
      attacker: 'You are a patient spy. You have already broken into a supplier whose software Orlo Freight trusts. Hide inside its next update, wake up on the right machine, and never make a sound.',
      defender: 'Your suppliers send software updates, and your machines install them without asking. One of those suppliers has a problem it does not know about yet. This intruder is quiet, so waiting for a loud alarm will not be enough.',
    },
    goal: {
      attacker: 'Reach the domain controller and send out company mail or files. You are a spy, so being noticed costs you more.',
      defender: 'Spot the quiet intruder before they hold the domain controller and carry off mail or files.',
    },
  },
  {
    id: 'helpful-assistant', title: 'The helpful assistant', realCase: 'echoleak-2025', entry: 'assistant', targets: ['storage', 'data'],
    hook: 'The AI assistant reads every email. So what if an email is written for the assistant?',
    briefing: {
      attacker: 'Orlo Freight has an AI assistant that reads mail and files to answer questions. It cannot always tell information from orders. Write an email a person would ignore and a machine would obey.',
      defender: 'Staff love the new AI assistant. It can read mail, files and customer documents. Nobody has asked what happens when a stranger writes to it.',
    },
    goal: {
      attacker: 'Get customer data out of cloud storage or the data warehouse.',
      defender: 'Keep customer data in the cloud where it belongs, without breaking the tools people rely on.',
    },
  },
];

export const SCENARIO_BY_ID = Object.fromEntries(SCENARIOS.map((s) => [s.id, s])) as Record<ScenarioId, Scenario>;
