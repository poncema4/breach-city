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
      attacker: 'You found a contractor login in a pile of leaked passwords. He used the same one everywhere. Orlo Freight never closed his account, so you can walk in through the VPN gateway.',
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
  {
    id: 'cold-port', title: 'The silent port', realCase: 'nagoya-2023', entry: 'vpn', targets: ['tos', 'scada', 'historian'],
    hook: 'Nobody touches a crane. One computer stops, and a whole harbor stands still.',
    briefing: {
      attacker: 'Orlo Freight runs its own container port. The cranes are huge, and the computer that tells them what to do is small and old. You work for a gang that sells silence by the hour. Find the way to the port, make sure that they cannot recover quickly, and stop it. Nobody gets hurt, because the safety system listens to nobody.',
      defender: 'Your port loads ships day and night. Its machines were built before anyone thought of the internet, and they trust whoever reaches them. One bridge leads there. If the port stops, trucks queue to the highway and cold goods start to warm up.',
    },
    goal: {
      attacker: 'Delete the spare copy or take the control room. Then lock the terminal system, which runs the port.',
      defender: 'Keep strangers away from the port, and keep the port working while you do it.',
    },
  },
  {
    id: 'help-desk-call', title: 'The helpful help desk', realCase: 'mgm-2023', entry: 'itd-01', targets: ['vault', 'data', 'dc'],
    hook: 'The strongest lock in the company has a phone number, and a friendly person answers.',
    briefing: {
      attacker: 'You are good with voices. Every company has a desk that helps people who are locked out, and helping is its whole job. Ask for a new key in the right name, and every system will greet you like an old friend.',
      defender: 'Your help desk is fast, kind and proud of it. It can give anyone a new password and a new second proof. The second proof is the code or tap that comes after a password. Somebody is about to ask for one.',
    },
    goal: {
      attacker: 'Steal the customer list, then lock the servers.',
      defender: 'Find out who is really behind a login, and take it back before the customer list leaves.',
    },
  },
  {
    id: 'familiar-face', title: 'The familiar face', realCase: 'arup-2024', entry: 'fin-01', targets: ['fin-01', 'fin-05'],
    hook: 'The finance chief is on the video call. So are two managers. None of them is real.',
    briefing: {
      attacker: 'No computer will be broken into today. Software can copy a voice and a face from a few public films. Copies like that are called deepfakes. Margot runs finance, Grace sends the payments, and Grace has never had a reason to doubt what she sees.',
      defender: 'Grace in supplier payments is careful and kind. One day she will get a message from her boss about a quiet deal. It will sound like Margot. It may even look like Margot. Your tools are habits: calling back, asking a second person, taking a minute.',
    },
    goal: {
      attacker: 'Win Grace\'s trust, get the money sent, and move it on before the bank can call it back.',
      defender: 'Find out who is real before money leaves. If it leaves, be fast enough to stop it.',
    },
  },
  {
    id: 'unlocked-window', title: 'The unpatched window', realCase: 'moveit-2023', entry: 'partner', targets: ['partner'],
    hook: 'A hole was found this morning. There is no fix yet, and you are not the only one who read about it.',
    briefing: {
      attacker: 'You know about a hole in a program that companies use to send files to each other. The maker does not know yet, so no fix exists. A hole like that is called a zero-day. Orlo Freight has that program, and it faces the internet. The moment the fix arrives, your window closes.',
      defender: 'Partners send and fetch files through your gateway all day. Today the maker of that program will announce a hole, and a fix will take hours. You cannot be faster than the news. You can decide what to switch off, and what should not be lying there at all.',
    },
    goal: {
      attacker: 'Copy at least two kinds of files, get them out, and tell the company that you have them.',
      defender: 'Keep the files inside while there is no fix, and do not shut out every partner for longer than you must.',
    },
  },
];

export const SCENARIO_BY_ID = Object.fromEntries(SCENARIOS.map((s) => [s.id, s])) as Record<ScenarioId, Scenario>;
