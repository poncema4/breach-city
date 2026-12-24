import type { RoomState } from '../game/types';
import type { DefenseId } from '../sim/types';
import { HOST_BY_ID } from '../sim/world';
import type { Inside, ItemKind } from './types';

type Item = Inside['floors'][number]['items'][number];
type Floor = Inside['floors'][number];

const item = (kind: ItemKind, name: string, about: string): Item => ({ kind, name, about });
/** Something an attacker would want. */
const prize = (kind: ItemKind, name: string, about: string): Item => ({ kind, name, about, prize: true });
const floor = (name: string, about: string, ...items: Item[]): Floor => ({ name, about, items });

// ---------------------------------------------------------------- things most laptops share

const shareHatch = item('door', 'The service hatch for admins', 'IT uses this door to copy files and run tools from afar. It is called an admin share. Whoever has the laptop\'s admin password can use it too.');
const remoteDoor = item('door', 'Remote desktop, the help desk\'s door', 'It lets the help desk see this screen and use the mouse from their own desk. Handy for repairs, and just as handy for an intruder with their login.');
const webDoor = item('door', 'The way out to the web', 'Browsing leaves here and passes through the web proxy. Stolen data and secret messages try to leave the same way.');
const guard = item('camera', 'The security guard program', 'It watches what programs do and tells the security desk when something looks wrong. It only helps if somebody reads the alert.');
const sharedAdmin = prize('key', 'The laptop admin password', 'IT set up every laptop from the same recipe, with the same admin password. Take it here and it opens the others, unless least privilege gave each laptop its own.');

const laptopDoors = (...extra: Item[]): Floor =>
  floor('Front doors', 'A door here is a network service, a program that waits for other computers to call.', ...(extra.length ? extra : [remoteDoor, webDoor]), shareHatch);

// ---------------------------------------------------------------- buildings with their own story

export const INSIDE: Inside[] = [
  {
    host: 'fin-03',
    floors: [
      laptopDoors(remoteDoor, webDoor),
      floor('The desk', 'What the clerk uses all day. Everything here can be reached by anyone who controls the laptop.',
        item('person', 'Nadia Brandt, accounts payable', 'She pays the suppliers. Opening invoices from people she has never met is her job, so she is a natural target.'),
        item('mail', 'Inbox, 61 unread', 'Most of it is invoices. A fake one does not need to be clever. It only needs to look like the other sixty.'),
        item('program', 'Spreadsheet and document programs', 'Documents can carry small programs called macros. That is how opening a file can start something else.'),
        item('screen', 'Sticky note with the Wi-Fi password', 'A small leak, but a real one. Anybody who photographs this desk has it.')),
      floor('Shared folders', 'A shared folder lives on the file server, but it feels like part of the laptop.',
        prize('files', 'Finance folder, open for editing', 'Nadia can change these files. So can any program running as Nadia, and that includes ransomware.'),
        prize('files', 'Supplier bank details', 'Change one account number and the next payment goes to a thief. Always confirm changes by phone.'),
        item('files', 'Invoices to pay, December', 'Dull to most people. To a scammer it is a script, with real names, real amounts and real dates.')),
      floor('Memory', 'Memory is where a computer keeps what it is using right now. Logins are kept here so people are not asked again and again.',
        prize('key', 'Help desk login, left behind', 'The help desk fixed this laptop last week and their login never quite left. It opens every laptop in the company. Least privilege would have cleared it away.'),
        sharedAdmin,
        prize('key', 'Nadia\'s own login', 'It opens her mail and the finance folder. Small on its own, and still enough to do harm.')),
    ],
  },
  {
    host: 'itd-01',
    floors: [
      laptopDoors(webDoor, item('door', 'Path to the admin jump server', 'IT laptops may knock on the admin jump server. That makes this laptop worth more than its neighbors.')),
      floor('The help desk', 'People call here when things break, so this team is trusted by everyone.',
        item('person', 'Theo Marsh, help desk', 'He is patient and quick to help. Attackers phone help desks because helping is the job.'),
        item('screen', 'Ticket queue, 23 open', 'Tickets describe what is broken and who is stuck. They are also a map of the company\'s weak spots.'),
        item('mail', 'Voicemail: "I lost my security key"', 'It may be true. A careful desk hangs up and calls back on the number it already has on file.')),
      floor('The tool room', 'Programs here can reach into other laptops.',
        prize('program', 'Remote support tool', 'One click puts Theo on any laptop in the company. In the wrong hands it does the same.'),
        item('files', 'Setup guide for new laptops', 'It lists every step for a new machine. If a password is written in step nine, everyone who reads the guide has it.'),
        item('camera', 'Record of every remote visit', 'It lists which laptop was visited, when and by whom. A visit with no ticket behind it is worth a question.')),
      floor('Memory', 'Theo is logged in, so proof of who he is sits here all day.',
        prize('key', 'The help desk login', 'It opens every laptop and the admin jump server. A physical key at the jump server would make it useless on its own.'),
        sharedAdmin,
        guard),
    ],
  },
  {
    host: 'exe-01',
    floors: [
      laptopDoors(remoteDoor, webDoor),
      floor('The corner office', 'Leaders are busy, well known and hard to say no to. Attackers use all three.',
        item('person', 'Helena Orlo, chief executive', 'Her name and job are on the public website. Targeting a leader by name has its own nickname, whaling.'),
        prize('mail', 'Private mailbox', 'Deals, complaints, staff changes. A spy wants to read it. A thief wants to learn how she writes.'),
        item('screen', 'Calendar, Lisbon until Thursday', 'If you know she is on a plane, you know when a fake message from her is hard to check.')),
      floor('The filing room', 'Few files, and each one matters.',
        prize('files', 'Plan to buy a rival, confidential', 'News like this can move prices and jobs. It is the sort of file attackers threaten to publish.'),
        prize('files', 'Board papers, spring', 'What the company worries about, in its own words.'),
        item('files', 'Family photos, 2,114 of them', 'Work laptops fill up with real life. Losing these hurts in a different way.')),
      floor('Memory', 'The logins this laptop is holding right now.',
        prize('key', 'Helena\'s login', 'It may not control any servers. It still carries her authority, and people act on that.'),
        item('robot', 'AI assistant, always open', 'It can read whatever Helena can read. If it is fooled, it is fooled with her access.'),
        guard),
    ],
  },
  {
    host: 'mail',
    floors: [
      floor('The dock', 'Every message from outside ties up here first.',
        item('door', 'Mail door, open to the world', 'Anyone on the internet may knock, because anyone may write to you. This door cannot simply be shut.'),
        item('pipe', 'Outgoing mail', 'Replies leave here. A sudden flood of them can mean somebody\'s account has been stolen.'),
        item('door', 'Webmail login', 'Staff read mail from anywhere. If it asks only for a password, so can a thief.')),
      floor('The sorting room', 'Where each message is checked before a person sees it.',
        item('program', 'Sender check', 'It asks whether the message really came from the company it names. Fakes often fail here, if the other company has set it up.'),
        item('program', 'Attachment test room', 'A sealed computer where a file can be opened safely and watched. It belongs to email filtering, which has to be switched on.'),
        item('vault', 'Quarantine, 312 messages', 'Suspicious mail waits here. Every so often somebody begs for one to be let out. Look twice before you do.')),
      floor('The archive', 'Copies of messages that have already been delivered.',
        prize('mail', 'All company mail, seven years', 'A diary of the whole company. For a spy, this room alone may be worth the trip.'),
        item('files', 'Mail log', 'Who wrote to whom, and when. After an attack it answers the first question: who else got that message?'),
        item('screen', 'Forwarding rules', 'A rule can send copies of every message to someone else. Attackers love quiet rules, so check them now and then.')),
    ],
  },
  {
    host: 'vpn',
    floors: [
      floor('The city gate', 'A VPN is a private tunnel from a laptop at home to the company network.',
        item('door', 'Remote login door', 'It faces the whole internet, day and night. A password alone is thin protection for a door like this.'),
        item('screen', 'Login screen in company colors', 'It looks official. Attackers copy it to make fake ones that collect passwords.'),
        item('camera', 'Visitor log', 'Every login, with time and place. A driver in Ohio who logs in from two continents in an hour is worth a call.')),
      floor('The key cabinet', 'The list of people who may come in.',
        prize('key', 'A contractor\'s login, two years old', 'He worked on the warehouse system and left. Nobody closed the account. If he used that password elsewhere, it may already be for sale.'),
        item('person', 'Night shift dispatcher, online', 'A real person using the gateway as intended. The hard part is telling a real person from someone with a stolen password.'),
        item('key', 'Slot for a physical key', 'With multi-factor login on, a password is not enough. You also need the key in your hand.')),
      floor('The engine room', 'The gate is a computer too, so it needs care.',
        item('program', 'Gateway software', 'It runs the tunnel. Holes in software like this are prized because it sits on the edge of the network. Update it first.'),
        item('files', 'Old settings from the last upgrade', 'Forgotten settings can keep a forgotten entrance alive.'),
        item('pipe', 'Tunnel to the company', 'Traffic inside is scrambled, so outsiders cannot read it. That hides an intruder just as well.')),
    ],
  },
  {
    host: 'proxy',
    floors: [
      floor('The checkpoint', 'A proxy is a go-between. Office laptops ask it for a web page, and it fetches the page for them.',
        item('door', 'Lane for office traffic', 'Thousands of requests an hour go through. A stolen laptop\'s messages hide in the same queue.'),
        item('pipe', 'Pipe to the internet', 'The main road out. It is also how stolen files usually try to leave.'),
        item('door', 'Settings door for administrators', 'Whoever gets in here decides which sites are allowed. It should answer only to IT.')),
      floor('The control room', 'Rules about where people may go.',
        item('program', 'Block list', 'Known bad addresses are refused. A brand-new bad address is not on the list yet, so this helps without being enough.'),
        item('screen', 'Top sites today', 'News, weather, football. A site that only one laptop visits, every sixty seconds, does not belong.'),
        item('program', 'File sharing rules', 'If staff may use only one sharing service, an upload to another one stands out.')),
      floor('The records', 'What this building remembers.',
        prize('files', 'Web history for the whole office', 'It shows investigators where a laptop called home. It also shows a snoop what everyone reads.'),
        item('camera', 'Large upload alarm', 'It rings when one machine sends far more than usual. It can be the last chance to stop a theft.'),
        item('robot', 'Traffic counter', 'It learns what a normal day looks like. You need to know normal before you can spot strange.')),
    ],
  },
  {
    host: 'website',
    floors: [
      floor('Shop window', 'This building is meant to be visited by strangers.',
        item('door', 'Web door, open to everyone', 'Customers use it, and so do people testing for weak spots. Being poked at all day is normal for a website.'),
        item('screen', 'Home page: "We move the world"', 'If an attacker changes this page, everyone sees it. It is embarrassing, and it is a sign that someone got in.'),
        item('mail', 'Contact form', 'Strangers type here and a computer reads it. Anything a stranger can type should be treated with care.')),
      floor('The workshop', 'The programs behind the page.',
        item('program', 'Page builder and nine add-ons', 'Each add-on was written by somebody else. One that has missed its updates can let a stranger in.'),
        item('person', 'Web editor, marketing', 'Changes photos and prices. This account should be able to do that and nothing more.'),
        prize('key', 'Website admin login', 'It controls the page. It should open nothing on the server island. If it does, the window has become a door.')),
      floor('The back room', 'What sits behind the public side.',
        prize('files', 'Quote requests, with names and phones', 'People trusted the company with these. Even a public website can hold private things.'),
        item('files', 'Visitor records', 'Every visit is written down. An attack often shows up here first, as somebody trying odd addresses again and again.'),
        item('pipe', 'Bridge toward the servers', 'The site may fetch a few facts from inside. The narrower this pipe is, the less a break-in here is worth.')),
    ],
  },
  {
    host: 'partner',
    floors: [
      floor('The loading dock', 'Ports, customs offices and suppliers connect their computers to ours here.',
        item('door', 'Door for partner systems', 'Programs talk to programs here, with no person involved. The technical word for such a door is API.'),
        item('key', 'Partner passes, 14 in use', 'Each partner shows a digital pass. If one is stolen, the thief looks exactly like that partner.'),
        item('pipe', 'Customs messages', 'Ships and forms, all day long. If this stops, containers sit on the dock.')),
      floor('The parcel room', 'Software updates from suppliers arrive here.',
        prize('program', 'Supplier update, signed and sealed', 'The signature proves who sent it. It cannot prove that the sender\'s own building was safe.'),
        item('vault', 'Closed test room', 'With supplier checks on, updates are tried here first, away from real machines.'),
        prize('person', 'Supplier support login', 'The supplier can sign in to fix problems. It is useful, and it is one more key held by someone you do not employ.')),
      floor('The records', 'Who came, and what they brought.',
        item('files', 'List of partners and what they can reach', 'Two names on it belong to firms the company stopped using. A stale list is how doors stay open.'),
        item('camera', 'Visit log', 'Support staff sign in when something breaks. A visit when nothing is broken deserves a question.'),
        prize('files', 'Three years of old deliveries', 'Payslips, customs papers and price offers. Everyone picked them up long ago, and nobody threw them away.')),
    ],
  },
  {
    host: 'jump',
    floors: [
      floor('The guarded door', 'A jump server is a halfway house. Administrators log in here first and only then reach the servers.',
        item('door', 'Remote desktop for administrators', 'The one approved way onto the server island. Because everything passes through it, it is the best place to stand guard.'),
        item('key', 'Slot for a physical key', 'With multi-factor login on, the door wants a key you can hold as well as a password. A thief on the phone does not have one.'),
        item('camera', 'Session recorder', 'It keeps a record of what administrators do. That protects honest ones as much as it catches others.')),
      floor('The tool bench', 'Everything here is made to control other machines.',
        prize('program', 'Server management console', 'From this screen you can start, stop and change any server. Few rooms in the city hold more power.'),
        item('files', 'Checklist for monthly maintenance', 'A boring list that keeps the company running. It also tells a reader exactly what each server does.'),
        item('pipe', 'Paths to every server', 'This building can reach them all. That is why nobody should read mail or browse the web from here.')),
      floor('Memory', 'Who is logged in at this moment.',
        prize('key', 'Domain administrator login', 'An administrator is signed in here. This login is obeyed by nearly every machine in the company. It is the biggest key on the island.'),
        prize('key', 'Help desk login', 'The help desk may come this far. That is why stealing it from a laptop matters so much.'),
        item('person', 'Ruben Okafor, system administrator', 'He left his session open while he went for coffee. Logging out would have cleared the key from memory.')),
    ],
  },
  {
    host: 'dc',
    floors: [
      floor('The front counter', 'Every login in the company is checked in this building.',
        item('door', 'Login check', 'Each morning, every laptop comes here to ask if a password is right. If this stops, almost nobody can work.'),
        item('door', 'Directory lookup', 'Any company computer may ask who works here and which machines exist. It is needed every day, and it helps an intruder draw a map.'),
        item('camera', 'Failed login counter', 'A few mistakes are human. One wrong try on each of five hundred accounts is somebody guessing.')),
      floor('The rule room', 'Orders written here are followed by every machine in the domain, the group of computers that trusts this server.',
        prize('program', 'Group Policy, rules for every machine', 'One rule here can change every computer at once. It can lock screens after ten minutes. It can also deliver ransomware.'),
        item('files', 'Login script from 2016', 'It still runs each morning and nobody remembers why. Old scripts like this can hide passwords and surprises.'),
        prize('files', 'Who belongs to which group', 'Groups decide what people may open. Adding one name to the right group is a quiet way to gain power.')),
      floor('The vault of names', 'The list that everything else depends on.',
        prize('vault', 'Password records for the whole company', 'They are stored in scrambled form, but an attacker who takes them can still do great harm. Afterward, every password has to be changed.'),
        prize('key', 'Domain administrator accounts', 'Whoever holds one can become anyone. A company needs only a few, and each should be used rarely.'),
        item('vault', 'Offline copy of this server', 'A clean copy, kept unplugged. Without it, rebuilding the company starts from a blank page.')),
    ],
  },
  {
    host: 'files',
    floors: [
      floor('The entrance', 'Everyone in the company walks through here several times a day.',
        item('door', 'File sharing door', 'It uses SMB, the way Windows computers share files. People need it, so it stays open even when the network is divided.'),
        item('robot', 'Nightly copy to the backup vault', 'At 1 a.m. everything here is copied. Whatever was written after that is not in the copy yet.'),
        item('camera', 'Mass change alarm', 'Ten thousand files changed in a minute is not a person typing. It is probably ransomware.')),
      floor('Department shelves', 'Each team has a shelf. Permissions decide who may open it.',
        prize('files', 'Payroll export, March', 'Someone saved it here "just for a minute". It has names, pay and bank details, and too many people can read it.'),
        prize('files', 'Customer contracts', 'Prices and promises. Attackers copy files like these first, then threaten to publish them.'),
        item('files', 'Finance folder', 'The clerk on FIN-03 can edit this. If her laptop falls, this shelf can fall too, with no other key needed.'),
        item('files', 'Holiday party photos', 'Harmless, and usually the biggest folder on the server.')),
      floor('The forgotten corner', 'Every file server has one.',
        prize('key', 'IT scripts folder, with passwords inside', 'A script needs a password to run at night, so somebody typed it straight in. It opens the warehouse system, the orders app and the orders database.'),
        prize('files', 'passwords_OLD_do_not_use.xlsx', 'The name is a promise nobody kept. Attackers search for this word first.'),
        item('files', 'Copy of a copy of the 2019 budget', 'Clutter hides danger. Files you no longer need can still be stolen.')),
    ],
  },
  {
    host: 'erp-app',
    floors: [
      floor('The main hall', 'This is the program the whole company works in. Such systems are called ERP, short for enterprise resource planning.',
        item('door', 'Web door for staff', 'Everybody logs in here to enter and look up orders. It must stay open, so it must be looked after.'),
        item('person', '87 people logged in', 'Dispatch, sales and finance, all at once. Switch this off and the company stops within minutes.'),
        item('screen', 'Orders waiting: 1,204', 'Each one is a truck, a driver and a customer who was promised something.')),
      floor('The machine room', 'Where the work gets done.',
        item('program', 'Order engine', 'It turns a phone call into a truck on the road. It trusts whatever the database says.'),
        item('program', 'Invoice printer', 'It sends the bills. If it stops, money stops coming in a few weeks later.'),
        item('pipe', 'Line to the orders database', 'The app asks and the database answers. No one else should be on this line.')),
      floor('Behind the counter', 'What the program needs in order to work, and what people left behind.',
        prize('key', 'A password that programs use', 'Programs log in too. This one opens the orders database, and it sits in a settings file on this machine.'),
        prize('key', 'Administrator login from last month\'s repair', 'Somebody powerful fixed something here and their login stayed in memory. Least privilege keeps such logins off machines like this.'),
        item('files', 'Error log', 'It says what went wrong, and sometimes it says too much. Passwords have a way of ending up in logs.')),
    ],
  },
  {
    host: 'erp-db',
    floors: [
      floor('The service window', 'A database is a very large, very organized filing cabinet.',
        item('door', 'Database door', 'Only the orders app and the warehouse system should knock here. If a laptop does, something is wrong.'),
        item('camera', 'Query watcher', 'A query is a question to the database. "Show me one order" is normal. "Show me everything" is not.'),
        item('robot', 'Tidy-up job, 3 a.m.', 'Regular jobs like this make up the normal rhythm. A new job that nobody added breaks it.')),
      floor('The stacks', 'What the company knows.',
        prize('vault', 'Every order since 2009', 'The memory of the business. This is what the attacker is after in the story of the forgotten login.'),
        prize('files', 'Customers and their prices', 'Rivals would love to see it. Customers would not love to be seen in it.'),
        item('files', 'Truck and driver records', 'Who drove what, and where. Quiet data about real people.')),
      floor('The keeper\'s office', 'Who can change how the cabinet works.',
        prize('key', 'Database administrator login', 'It can read, change or delete anything here. It should belong to a person, never to a script.'),
        item('person', 'Mei Tanaka, database administrator', 'Knows which questions are normal. When something is odd, Mei is the best alarm in the building.'),
        item('vault', 'Copy from last night', 'It lives here until it moves to the backup vault. A copy on the same machine does not count as a backup.')),
    ],
  },
  {
    host: 'backup',
    floors: [
      floor('The vault door', 'Clean copies of every server are kept here. This is how the city comes back after a disaster.',
        item('door', 'Delivery slot for nightly copies', 'Servers bring their data here at night. It should let things in and be very fussy about anything else.'),
        item('door', 'Backup control panel', 'Whoever gets in here can delete the copies, so attackers head for it before they lock anything.'),
        item('camera', 'Deletion alarm', 'Hardly anyone deletes backups on purpose. If this rings, treat it as an emergency.')),
      floor('The shelves', 'Rows of copies, newest at the front.',
        prize('vault', 'Last night\'s copies, 11 servers', 'With these the company can rebuild. Without them, the only offer on the table comes from a criminal.'),
        item('vault', 'Older copies, thirty days', 'An intruder may have been inside for weeks. Older copies let you go back to a time before they arrived.'),
        item('files', 'Restore test, last done in August', 'Practice shows whether the copies work and how long it takes. August is too long ago.')),
      floor('The lock', 'What decides whether this vault survives.',
        item('key', 'Time lock', 'With locked backups on, nobody can change or delete a copy until its date comes up. That includes administrators.'),
        prize('key', 'Backup administrator login', 'If it works like every other company login, whoever takes the domain controller takes this as well. Keep it separate.'),
        item('robot', 'Tape robot', 'It copies data to tape, and a person carries the tape away. Nobody can hack a tape that sits in a cupboard across town.')),
    ],
  },
  {
    host: 'soc',
    floors: [
      floor('The listening room', 'A company calls this its security operations center, or SOC. Every machine in the city can send its records here.',
        item('pipe', 'Records from every building', 'Logins, programs, connections. With central logging on, a copy arrives here before an intruder can erase the original.'),
        item('program', 'The matching engine', 'It looks for patterns across machines. One login on five laptops in ten minutes is a pattern.'),
        item('door', 'Door for security staff', 'If an attacker gets in here, they can read what the defenders know. Few people should have this key.')),
      floor('The watch floor', 'Where people turn alerts into decisions.',
        item('person', 'Amara Diallo, security analyst', 'Decides which alerts are real. The skill is knowing what normal looks like and asking one more question.'),
        item('screen', 'Alert wall, 48 today', 'Most will turn out to be nothing. Too many false alarms and people stop looking, and attackers count on that.'),
        item('mail', 'Note from the night shift', '"FIN-03 looked odd at 9:40. Probably nothing?" Notes like this one start a lot of good investigations.')),
      floor('The red cabinet', 'What the team reaches for on a bad day.',
        prize('program', 'Isolation switch', 'It cuts any machine off the network with one click. Powerful, so an attacker would like to use it or break it.'),
        item('files', 'Response plan, printed', 'It is on paper because the computers may be locked. It says who decides, who calls and what comes first.'),
        item('files', 'Phone list', 'If an intruder can read the mail, plan by phone.')),
    ],
  },
  {
    host: 'patch',
    floors: [
      floor('The parcel counter', 'Updates come in from software makers and go out to every company machine.',
        item('pipe', 'Deliveries from suppliers', 'New versions arrive most days. The machine trusts anything with the right signature.'),
        item('door', 'Pickup door for all machines', 'Every company computer checks here for updates. They install what they are given.'),
        item('door', 'Admin panel', 'Whoever runs this panel chooses what gets installed everywhere. Lock it like the domain controller.')),
      floor('The packing room', 'Where updates wait before they go out.',
        prize('program', 'The delivery queue', 'Anything placed in here lands on the whole company. Attackers see a free delivery service.'),
        item('files', 'Updates waiting for approval, 37', 'Some fix holes that are already being used in real attacks. Those should go first.'),
        item('vault', 'Test bench', 'A few spare machines get each update first. If they break or behave oddly, nobody else has to.')),
      floor('The records', 'Who is up to date, and who is not.',
        prize('screen', 'Machines behind on updates', 'A to-do list for the defender and a shopping list for the attacker. Same page, two readers.'),
        item('files', 'Fingerprint list', 'Each good file has a digital fingerprint. If a file\'s fingerprint is different, somebody changed it.'),
        item('robot', 'The updater that forgot itself', 'It updates everyone else. It has not updated this server in five months.')),
    ],
  },
  {
    host: 'wms',
    floors: [
      floor('The warehouse floor', 'This system knows where every pallet is.',
        item('door', 'Door for handheld scanners', 'Scanners report each box all day long. They are small, simple computers that rarely get updates.'),
        item('robot', 'Forklift schedule', 'Real machines move because of what this program says. A wrong number here is a pallet in the wrong place.'),
        item('screen', 'Dock doors, live', 'If this goes dark, people walk the aisles with clipboards and trucks start to queue.')),
      floor('The office', 'The programs and the people behind them.',
        item('program', 'Pallet finder', 'Old, reliable and hard to replace. Systems like that often miss updates because everyone is afraid to touch them.'),
        prize('person', 'A contractor\'s account, still active', 'The contractor built part of this system and left two years ago. The login still opens it.'),
        item('person', 'Joss Lindqvist, warehouse lead', 'Joss would notice a strange pallet long before a strange login. Tell people what to look for.')),
      floor('Back room', 'What the program keeps for itself.',
        prize('key', 'A password that programs use', 'This system logs in to the orders database with it. The same password also works on the orders app, so one theft opens three doors.'),
        item('files', 'Stock count, last Sunday', 'Printed, which turns out to be lucky. Paper still works when screens do not.'),
        item('pipe', 'Line to the orders database', 'Stock levels go one way and orders come back. An intruder could follow the same line.')),
    ],
  },
  {
    host: 'hr-app',
    floors: [
      floor('Reception', 'The system that knows everybody who works here.',
        item('door', 'Staff web door', 'Everyone uses it to book time off. Only a few people may go further in.'),
        item('screen', 'Time off requests, 19', 'Everyday work. It also tells a snoop who is away this week.'),
        item('person', 'Colette Aubry, people team', 'Colette can see more about people here than almost anyone. With that access comes a duty to guard it.')),
      floor('The record room', 'Private facts about real people.',
        prize('files', 'Staff records, 640 people', 'Addresses, birthdays, emergency contacts. You can change a stolen password. You cannot change your birthday.'),
        prize('files', 'Pay and bank details', 'Thieves use these to move a salary to another account. Confirm every change with the person.'),
        prize('files', 'Medical notes, restricted', 'The most private shelf in the building. Every look at it should be written down.')),
      floor('Behind the scenes', 'What makes it work.',
        item('program', 'Payroll run, last working day', 'It pays everyone, once a month. Attackers know the date too, and like to strike when pressure is highest.'),
        item('robot', 'New starter robot', 'It creates accounts for new people. It should also close accounts when people leave, and that half is often forgotten.'),
        item('camera', 'Access log', 'It shows who opened which record. Curiosity about a famous colleague is a breach too.')),
    ],
  },
  {
    host: 'intranet',
    floors: [
      floor('The noticeboard', 'An intranet is a website for staff only.',
        item('door', 'Web door for staff', 'Open to every desk, so anyone on any laptop can try it. That includes an intruder on a laptop.'),
        item('screen', 'Lunch menu and staff news', 'The most visited page in the company. If someone hid something nasty here, everyone would walk past it.'),
        item('screen', 'Staff directory, with photos', 'Names, jobs and phone numbers. It helps new people settle in, and it helps a stranger sound like one of them.')),
      floor('The forms desk', 'Requests that used to be on paper.',
        item('files', 'Form for a new laptop', 'Knowing how requests normally look makes a fake one easier to spot.'),
        prize('files', 'How to reach the VPN, step by step', 'Written to be helpful, with pictures. An intruder will be grateful for it too.'),
        item('person', 'Page owner: "ask Greta"', 'Greta retired. Pages without an owner are pages without updates.')),
      floor('The attic', 'Old parts that nobody has cleaned out.',
        item('program', 'Page software, three versions behind', 'Staff sites are easy to forget at update time. An old hole here is a step onto the server island.'),
        prize('key', 'Password in a settings file', 'The site needs it to show order numbers on the front page. It opens far more than that.'),
        item('files', 'Pages from 2014', 'Nobody reads them. They can still be broken into.')),
    ],
  },
  {
    host: 'print',
    floors: [
      floor('The counter', 'Shipping labels and customs papers pass through here all day.',
        item('door', 'Print door, open to all desks', 'Everyone needs to print, so every machine may connect. That makes it a handy place for an intruder to stand.'),
        item('pipe', 'Queue for the warehouse printers', 'No labels, no trucks. Small servers can stop big companies.'),
        item('screen', 'Printer 4: out of paper again', 'The most common alert in the building. People learn to ignore alerts because of printers like this one.')),
      floor('The press room', 'The programs that turn files into paper.',
        item('program', 'Drivers for 26 printers', 'A driver is a small program that speaks to one kind of printer. Some run with a lot of power, so old ones are a risk.'),
        prize('files', 'Print jobs held in memory', 'Contracts, payslips and letters wait here on their way to paper. They can be read while they wait.'),
        item('robot', 'Label machine', 'It prints 4,000 labels a day and asks no questions.')),
      floor('The cupboard', 'What people forget about.',
        prize('key', 'Scan-to-folder password', 'The office scanner logs in to the file server to save scans. That login is stored here.'),
        item('files', 'Blank customs forms', 'With these and a pen, the port can keep working for a day.'),
        item('camera', 'Page counter', 'Somebody printing 900 pages at midnight is either very keen or up to something.')),
    ],
  },
  {
    host: 'cloud-app',
    floors: [
      floor('The arrivals deck', 'Customers come here to see where their shipment is.',
        item('door', 'Customer login', 'Thousands of customers use it, and many reuse passwords. A login copied from another site may work here too.'),
        item('door', 'Door for customers\' own programs', 'Big customers connect their systems straight to ours. Each connection has a key, and each key can be lost.'),
        item('screen', 'Shipment map', 'Every dot is a container. Customers trust it, so it has to be right.')),
      floor('The engine deck', 'The code that runs the portal.',
        item('program', 'Tracking service', 'It answers "Where is my box?" about a million times a week.'),
        item('program', 'A software part with a known hole', 'The portal is built from parts made by others. One has a flaw that became public months ago. The fix takes an hour, if somebody makes time.'),
        item('pipe', 'Line to cloud storage', 'It fetches delivery papers. It should be able to see only the papers of the customer who is asking.')),
      floor('The locker room', 'Keys the program carries.',
        prize('key', 'The build robot\'s key', 'Left in the settings during a rushed release. It opens the build server, where the company\'s software is made.'),
        prize('files', 'Customer accounts', 'Names, emails and scrambled passwords. If these leak, the company has to tell everybody.'),
        item('camera', 'Login watcher', 'A hundred failed logins from one place is a robot trying stolen passwords.')),
    ],
  },
  {
    host: 'storage',
    floors: [
      floor('The receiving deck', 'Cloud storage holds files in big containers called buckets.',
        item('door', 'Storage door on the internet', 'It can be reached from anywhere. Permissions are the only wall, so they have to be right.'),
        item('pipe', 'Uploads from the customer portal', 'Delivery papers arrive here all day.'),
        item('camera', 'Download meter', 'It shows how much is being taken out. A big jump on a quiet Sunday means somebody is emptying shelves.')),
      floor('The containers', 'Each bucket has its own rules about who may look inside.',
        prize('files', 'Scanned delivery papers', 'Signatures, addresses and what was in the box. This is what the attacker wants in the story of the helpful assistant.'),
        prize('files', 'Passport scans for customs', 'Collected for one trip and kept for years. If you do not need it, delete it. Nobody can steal what is gone.'),
        prize('files', 'export_final_v2, everything in one file', 'Made for a meeting and forgotten. One file like this can hold more than a whole server.')),
      floor('The rule board', 'Who may read what.',
        item('key', 'Public access switch', 'Off means strangers get nothing, whatever other mistakes are made. Leave it off.'),
        item('person', 'The assistant\'s reading pass', 'The AI assistant may read these files to answer questions. If it is fooled, this pass is what the attacker uses.'),
        item('files', 'Permissions from the first week', 'Set wide open so the project could start quickly. Nobody came back to narrow them.')),
    ],
  },
  {
    host: 'data',
    floors: [
      floor('The loading ramp', 'A data warehouse gathers copies from many systems so people can study them.',
        item('pipe', 'Nightly feed from the orders database', 'The original is guarded on the server island. This copy deserves the same care.'),
        item('door', 'Door for reporting tools', 'Analysts connect from their laptops. Each should see only the tables they need.'),
        item('robot', 'Table builder', 'It turns raw records into neat tables at 4 a.m.')),
      floor('The long shelves', 'Years of history, all in one place.',
        prize('vault', 'Eleven years of shipping data', 'Who shipped what, to whom, and how often. Put together, small facts become big secrets.'),
        prize('files', 'Customer table, names included', 'Reports rarely need names. Leaving them out would make this table far less worth stealing.'),
        item('files', 'Test copy with real people in it', 'Somebody needed sample data and took the real thing. Test areas get less protection, so this happens more than it should.')),
      floor('The reading room', 'Where questions are asked.',
        item('person', 'Farid Nasser, data analyst', 'Asks big questions every day, so a big question from this account looks normal. An intruder would like to borrow it.'),
        item('screen', 'Dashboard: late deliveries', 'Built from millions of rows and showing one number. That is what this place is for.'),
        item('camera', 'Question log', 'It records who asked for what. "Everything, please" at 3 a.m. stands out.')),
    ],
  },
  {
    host: 'vault',
    floors: [
      floor('The hatch', 'A key vault hands out passwords and keys to programs, so nobody has to write them down.',
        item('door', 'Request window', 'A program shows who it is and gets one key. The door is narrow on purpose.'),
        item('camera', 'Ledger of every request', 'Each key that goes out is written down. After a theft, the ledger shows which keys to change.'),
        item('robot', 'Key changer', 'It swaps keys for new ones on a schedule. A stolen key that changed last night is worth nothing.')),
      floor('The strong room', 'Everything here opens something else.',
        prize('vault', 'The master cloud key', 'It opens cloud storage, the data warehouse and this vault. With tight cloud permissions, no single key can do so much.'),
        prize('key', 'Payment service key', 'It lets the company charge customers. In other hands it lets somebody else do that.'),
        prize('key', 'Signing key for company software', 'It puts the company\'s seal on its programs. Steal it and you can make a fake look real.')),
      floor('The duty desk', 'Who decides who gets a key.',
        item('person', 'Vault owners, two people', 'Changes need both of them. One person can be tricked. Tricking two is much harder.'),
        item('files', 'Access list', 'It says which program may ask for which key. A short list is a good list.'),
        item('key', 'Emergency key, sealed envelope', 'For the day when nothing else works. If the seal is broken, everyone wants to know why.')),
    ],
  },
  {
    host: 'assistant',
    floors: [
      floor('The front desk', 'Staff ask questions here in plain language.',
        item('robot', 'The assistant itself', 'It is quick, polite and eager to help. It has no gut feeling about who is asking.'),
        item('screen', '"Where is order 5512?"', 'A normal question. The assistant finds the answer in seconds, across mail and files.'),
        item('door', 'Chat window for staff', 'You log in to talk to it. The trouble is that strangers can reach it too, by writing an email it will read.')),
      floor('The reading room', 'What it reads before it answers.',
        prize('mail', 'Company mail, as it arrives', 'Some of it comes from strangers. The assistant reads every word, including words meant only for the assistant.'),
        prize('files', 'Shared folders and customer documents', 'It can only leak what it can read. Tight permissions keep this shelf small.'),
        item('mail', 'A newsletter with a strange last paragraph', 'White text on a white background, invisible to people. It is addressed to the assistant. This is prompt injection.')),
      floor('The tool shelf', 'What it can do, besides talk.',
        item('program', 'Search', 'It looks through everything the asking person may see. At least, it should check that.'),
        prize('program', 'Send a message', 'Handy, and risky. A fooled assistant with this tool can carry data out of the building.'),
        item('key', 'Approval button for a person', 'With AI guardrails on, anything leaving the company waits for a human to say yes.')),
      floor('The rule book', 'The limits it works within.',
        item('files', 'Instructions from the makers', '"Be helpful. Do not share secrets." Good advice, but words can be argued with by other words.'),
        item('vault', 'Hard limits, written in code', 'These do not depend on the assistant being wise. Code checks each action and says yes or no.'),
        item('camera', 'Record of every action', 'What it read, what it said and what it did. If it was fooled, this shows how far it went.')),
    ],
  },
  {
    host: 'build',
    floors: [
      floor('The goods entrance', 'Programmers send their code here, and this machine turns it into software that runs.',
        item('door', 'Door for new code', 'Only the company\'s programmers may deliver. A stolen programmer login would let a stranger add a line or two.'),
        item('pipe', 'Parts from the internet', 'Modern software uses hundreds of ready-made parts. Each one is a small act of trust.'),
        item('person', 'Ines Carvalho, programmer', 'Ines checks other people\'s changes before they go in. A second pair of eyes catches mistakes and mischief.')),
      floor('The factory', 'The belt runs day and night.',
        item('robot', 'The build robot', 'It puts the pieces together the same way every time. Nobody watches it closely, and that suits an intruder.'),
        prize('program', 'The step before the seal', 'Slip something in here and it goes out signed as company software. It happened to a real company in 2020.'),
        item('screen', 'Build 4,417: passed', 'Green means the tests worked. It does not mean nobody touched the code.')),
      floor('The shipping room', 'Finished software leaves from here.',
        prize('key', 'The master cloud key', 'The robot uses it to put new versions live. It can do far more than that, so it is the best thing in the building to steal.'),
        prize('files', 'All of the company\'s source code', 'The recipe for everything the company built. People sometimes leave passwords in it.'),
        item('files', 'List of parts in each release', 'When a part turns out to be bad, this list tells you in a minute whether you used it.')),
    ],
  },
  // ---------------------------------------------------------------- the port
  {
    host: 'tos',
    floors: [
      floor('The gatehouse', 'The terminal system decides where every container goes. This is how the rest of the company reaches it.',
        item('door', 'Door to the server island', 'Orders come in here from the warehouse system. It is the one door that has to stay open on a working day.'),
        item('camera', 'Guard post at the port bridge', 'Someone should stand here and ask every visitor where they are going. Computers call this a separate zone for machines.'),
        item('person', 'Anneke Visser, shift planner', 'Anneke has moved boxes for twenty years, first with a pencil. If a container turns up twice on the screen, the phone rings a minute later.')),
      floor('The planning room', 'Forty thousand boxes, and each one has an address.',
        item('screen', 'The yard, seen from above', 'Every rectangle is a real steel box. If this picture is wrong, a crane driver goes looking in the rain.'),
        prize('program', 'The ship loading plan', 'Heavy boxes at the bottom, urgent ones on top. Cranes and trucks wait for this list. Without it the port stands still, even though every machine works.'),
        item('robot', 'Truck booking robot', 'It gives each truck a time slot. When it stops, the queue reaches the highway within the hour.')),
      floor('The back office', 'What the system knows, and what helps when it does not.',
        prize('files', 'Cargo lists, with contents and owners', 'It says which box holds phones and which holds fish. Thieves have paid for lists like this.'),
        prize('key', 'Port operator\'s login', 'The same login opens the readings archive. Everyone on the shift knows it, so nobody can say who used it.'),
        item('vault', 'Box of clipboards and radios', 'It looks like a joke until the screens go dark. Ports have worked this way before, slowly and safely.')),
    ],
  },
  {
    host: 'scada',
    floors: [
      floor('The way in', 'The control room watches every machine in the port. The people here call the system SCADA.',
        item('door', 'Door to the machines', 'Cranes, gates and cold boxes report here every second. They answer any voice that speaks their language, and they never ask who is speaking.'),
        item('door', 'Visitors\' door', 'It leads to the terminal system and the archive next door. Inside the port, neighbors trust each other. That is convenient and old-fashioned.'),
        item('person', 'Piet Kramer, control room lead', 'Piet can hear from the hum if a motor is tired. Nobody ever mentioned that a stranger could use these screens too.')),
      floor('The big wall', 'Thirty screens, two people at night.',
        item('screen', 'All cranes, live', 'Green means moving and gray means waiting. An operator who cannot see this stops everything, and that is the right thing to do.'),
        item('screen', 'Alarm list, 212 lines', 'Most lines are about a door that does not close properly. An important alarm can hide in a list like this.'),
        prize('program', 'The command panel', 'From here a person can start and stop machines. It is worth more to an attacker than any file in the port.')),
      floor('Under the desk', 'The computers that nobody wants to restart.',
        item('vault', 'List of allowed programs', 'These computers do the same job for fifteen years, so a short list of allowed programs suits them well.'),
        item('files', 'Handbook for a night without screens', 'Who to call, what to stop and in which order. It has a coffee stain on page two, so somebody has read it.'),
        item('program', 'An operating system from long ago', 'The maker stopped fixing it years ago. Replacing it means stopping the port for a week. So it stays, and the walls around it matter more.')),
    ],
  },
  {
    host: 'historian',
    floors: [
      floor('The reading room', 'Every machine in the port tells this archive how it feels, once a second. Its nickname is the historian.',
        item('door', 'Counter for the office', 'People on the server island read reports here. A good counter lets them read and never lets them reach through.'),
        item('pipe', 'Line from every machine', 'Temperatures, weights and wind speeds arrive all day. The line should run in one direction only.'),
        item('person', 'Ilse Brandt, reports', 'Ilse can prove that a box of vaccine stayed cold all the way. Customers pay for that proof.')),
      floor('Ten years of numbers', 'Dull on most days, and gold after an accident.',
        item('files', 'Wind and weight, since 2015', 'After a storm, everyone suddenly wants to see these.'),
        prize('files', 'Cold chain records', 'They show if food and medicine stayed cold. If someone changed them, spoiled goods could look fine.'),
        item('screen', 'Power use, by crane', 'Someone who reads this for a month knows exactly when the port is busy and when it sleeps.')),
      floor('The strong room', 'One shelf here has nothing to do with readings.',
        prize('vault', 'The terminal system\'s spare copy', 'There was free space here, so somebody put the only spare copy on this shelf. With it, a stopped port is back within a day.'),
        item('key', 'Slot for a write lock', 'A lock here would keep the spare copy safe from everyone, administrators included.'),
        item('camera', 'Diary of visitors', 'It notes who read what. Almost nobody reads the diary itself.')),
    ],
  },
  {
    host: 'eng',
    floors: [
      floor('The workshop door', 'This is the computer that teaches the machines what to do.',
        item('door', 'Door for the crane maker', 'The company that built the cranes repairs them from another country. This door was made for them, and it saves a flight every month.'),
        item('door', 'Socket for visiting laptops', 'Technicians plug in here. Nobody knows what those laptops did yesterday.'),
        item('person', 'Bram Oosting, automation engineer', 'Bram speaks to machines all day and prefers it that way. Half of the programs that run here were written at this desk.')),
      floor('The workbench', 'Tools for machines that weigh more than a house.',
        prize('program', 'The machine programming tool', 'It can change what a machine does. That is why this computer belongs behind the thickest wall in the port.'),
        item('screen', 'Crane 3, waiting for a repair', 'A worn cable, booked for Thursday. The maker will sign in from far away and have a look.'),
        item('vault', 'Shelf of approved software', 'This station needs six programs. A list of those six would turn everything else away.')),
      floor('The drawing cabinet', 'Knowledge that took years to collect.',
        prize('files', 'Drawings of every machine', 'How each one is built, wired and connected. A stranger would need months to work this out alone.'),
        prize('key', 'The maker\'s service password', 'It has not changed since the cranes arrived. Everyone meant to ask who else knows it.'),
        item('files', 'Program copies, on old disks', 'If a machine forgets what to do, Bram can teach it again from these. The computer still has a drive for them.')),
    ],
  },
  {
    host: 'gate',
    floors: [
      floor('The barrier', 'Every truck that enters or leaves passes this point.',
        item('door', 'Barrier for trucks', 'It opens when the number plate is on today\'s list. A driver who is not on it gets a long conversation.'),
        item('camera', 'Number plate camera', 'It reads a plate in half a second, even in the rain. It would read a fake one just as quickly.'),
        item('person', 'Marta Kos, gate guard', 'Marta looks into the cab as well as at the screen. That habit has caught more thieves than the camera.')),
      floor('The booth', 'A small computer with a big job.',
        prize('files', 'Today\'s list of trucks', 'Plate, driver, box and pickup code. A thief with this list could drive away with somebody else\'s cargo.'),
        item('screen', 'Queue outside, 38 trucks', 'On a bad day the line reaches the highway. Then the police call, and after them the mayor.'),
        item('program', 'The gate program', 'It asks the terminal system before it opens. When there is no answer, the barrier stays down.')),
      floor('The cupboard', 'For days when nothing works.',
        item('files', 'Paper passes and a stamp', 'With these and a radio, Marta lets in one truck every four minutes. It is slow, and it works without power.'),
        item('pipe', 'Line to the terminal system', 'Everything the gate knows comes through here. If the port bridge goes up, this line stays inside the port and keeps working.'),
        item('key', 'Key for the barrier, a real one', 'It is made of brass. Nobody can steal it over the internet.')),
    ],
  },
  {
    host: 'crane',
    floors: [
      floor('The cabinet at the foot', 'A small gray computer steers a machine as tall as a twenty-story building.',
        item('door', 'Socket for orders', 'Orders arrive here from the control room. The controller follows them without asking who sent them. It was built when nobody expected strangers.'),
        item('pipe', 'Cable up to the motors', 'Orders turn into movement here. The safety system has a cable of its own, and it always has the last word.'),
        item('screen', 'Wind speed, 31 miles per hour', 'Above a certain wind the crane locks itself. A person cannot talk it out of that, and neither can a computer.')),
      floor('The program', 'A short list of rules, repeated many times a second.',
        prize('program', 'The crane\'s program', 'It says how fast, how high and how gently. Only the engineering station should ever change it.'),
        item('robot', 'Anti-sway helper', 'It keeps a swinging box calm. Drivers say it has better hands than they do.'),
        item('files', 'Repair log', 'New cable in March, new brakes in June. The people who look after a machine know what normal looks like.')),
      floor('The driver\'s cab', 'A chair behind tall windows, high above the ships.',
        item('person', 'Jory Bakker, crane driver', 'Jory sees the box, the deck and the people below. When something feels wrong, two hands come off the levers, and the crane stops.'),
        item('key', 'Red stop button', 'It cuts the power directly. No program sits between this button and the motors.'),
        item('camera', 'Camera under the hook', 'It shows the driver what eyes cannot reach from up here. It helps, and nobody relies on it alone.')),
    ],
  },
  {
    host: 'reefer',
    floors: [
      floor('The plug-in yard', 'Containers with a cooler inside are called reefers. There are 640 of them here today.',
        item('door', 'Socket for the control room', 'The control room reads every temperature through here and can change it as well. Reading is needed all day. Changing is needed twice a week.'),
        item('pipe', 'Power for 640 boxes', 'Without power a good box stays cold for hours. After that, somebody has to hurry.'),
        item('person', 'Noor Hadi, cold store', 'Noor walks past every box twice a shift with a thermometer. The screens are good, and checking is better.')),
      floor('The cold list', 'What is inside, and how cold it has to be.',
        item('screen', 'Frozen fish, minus 18', 'A few degrees too warm for a few hours, and it all goes in the trash.'),
        prize('files', 'Medicine deliveries, with dates', 'Some of these boxes are worth more than the ship. A thief would like to know which ones.'),
        item('screen', 'Alarm: box 5512 at minus 9', 'It is a real one. The door was open too long, and Noor is on her way.')),
      floor('The controller', 'It switches coolers on and off, and it never gets bored.',
        prize('program', 'The temperature settings', 'Whoever can change these can spoil a harvest without touching it. That is why the numbers are also checked by hand.'),
        item('robot', 'Defrost timer', 'It lets the ice melt for a few minutes each night. Everyone thinks something is broken when it starts.'),
        item('files', 'Hand-written temperature sheets', 'Twice a day, in pencil. If the screens ever lie, these pages will not agree with them.')),
    ],
  },
  {
    host: 'safety',
    floors: [
      floor('A room of its own', 'The safety system has one job. It stops machines before somebody gets hurt.',
        item('door', 'Steel door with one lock', 'There is no remote way in. Whoever wants to change something here has to stand in this room.'),
        item('screen', 'All quiet, 418 days', 'The best day for this system is a day when nobody thinks about it.'),
        item('person', 'Ria Dekker, safety officer', 'Ria says no to good ideas for a living. Three people walked home last year because of it.')),
      floor('The watchers', 'Simple parts that can be trusted.',
        item('camera', 'Light curtain at the rails', 'If a person steps through, the crane stops. It does not care who the person is or who sent the order.'),
        item('pipe', 'Its own cable to every machine', 'It shares no wire with the control room. An intruder in the port\'s computers cannot reach it from there.'),
        item('key', 'Red stop button for the whole port', 'Anyone may press it. Nobody has ever been in trouble for pressing it.')),
      floor('The logic', 'Few rules, tested by hand.',
        prize('program', 'The stop rules', 'Too close, too heavy, too windy, stop. Attackers have gone after systems like this elsewhere. So this one stands apart, and it takes no orders from anyone.'),
        item('vault', 'Sealed settings', 'A change needs two signatures and a real key. It takes a morning, and it should.'),
        item('files', 'Test book, one page a week', 'Every stop is tried out for real, every week. A safety system that nobody tests is a wish.')),
    ],
  },
];

// ---------------------------------------------------------------- every other desk

interface Desk {
  who: string;
  about: string;
  /** Something personal on the desk. */
  thing: Item;
  /** The one file this person guards. */
  file: Item;
}

const DESKS: Record<string, Desk> = {
  'dsp-01': { who: 'Lena Fuchs, route planner', about: 'She draws the day\'s routes before the sun is up. If her screen goes dark, two hundred trucks wait.', thing: item('screen', 'Map with 214 trucks', 'It shows where everything is right now. Thieves who steal cargo would like a look.'), file: item('files', 'Route plan, today', 'Useful until tonight, then worthless. Some data matters only because of when you lose it.') },
  'dsp-02': { who: 'Omar Haddad, truck tracker', about: 'He knows a late truck by its number. He would also notice a login that is not his, if anyone showed him the list.', thing: item('screen', 'Live truck positions', 'Drivers trust this screen. A false position could send help to the wrong road.'), file: item('files', 'Driver phone numbers', 'Personal numbers of real people. A list like this feeds scam calls.') },
  'dsp-03': { who: 'Bea Novak, driver booking', about: 'She books drivers all day and opens files from dozens of small firms. Each one is a chance for a fake.', thing: item('mail', 'Forty booking requests', 'They come from new addresses every week, so a strange sender is nothing strange.'), file: prize('files', 'Copies of driving licenses', 'Enough to pretend to be somebody. Keep them only as long as the law requires.') },
  'dsp-04': { who: 'Night shift, shared login', about: 'Four people use the same account. When something goes wrong, nobody can say who did it.', thing: item('key', 'Password taped under the keyboard', 'A shared login has to be written somewhere. That is one reason not to share logins.'), file: item('files', 'Night log, handwritten and scanned', 'Quiet hours make odd things easier to see. A note at 3 a.m. can solve a case.') },
  'dsp-05': { who: 'Sam Whitlock, late deliveries', about: 'He talks to unhappy customers and is used to urgent messages. Scammers sound urgent as well.', thing: item('mail', '"URGENT: where is my order?"', 'Most are real. Urgency is also the oldest trick in phishing, because it stops people from checking.'), file: item('files', 'Complaints, this quarter', 'Embarrassing if published. Attackers look for embarrassing.') },
  'sal-01': { who: 'Kofi Mensah, new customers', about: 'His job is to answer strangers. A message from someone unknown is good news to him.', thing: item('mail', 'Request for a quote, with attachment', 'It could be a new customer. It could be a trap dressed as one. They look the same.'), file: prize('files', 'Price list, internal', 'What the company really charges. Rivals would pay to see it.') },
  'sal-02': { who: 'Ingrid Solberg, renewals', about: 'She knows every customer\'s end date. A thief could use the same dates to send a very convincing bill.', thing: item('screen', 'Renewals due this month, 31', 'Timing makes a fake believable. This screen is all timing.'), file: prize('files', 'Signed contracts, scanned', 'Signatures, terms and names. Handy for anybody who wants to forge a letter.') },
  'sal-03': { who: 'Diego Ramos, sales pipeline', about: 'He keeps track of every deal in progress. If his account is stolen, so is the company\'s next year.', thing: item('program', 'Customer tracking program', 'It runs in a browser, so his password is worth as much as his laptop.'), file: prize('files', 'Deals close to signing', 'Secret until they are done. Someone who knows them early can do harm.') },
  'sal-04': { who: 'Priya Raman, regional lead', about: 'She travels a lot and works from hotels and trains. Her laptop meets more strange networks than any other.', thing: item('screen', 'Boarding pass, saved to desktop', 'Small personal details help an attacker write a message that feels real.'), file: prize('files', 'Sales plan for the region', 'Who to call, what to offer and how low to go.') },
  'sal-05': { who: 'Demo account, no owner', about: 'A shared laptop for showing the product. Nobody owns it, so nobody updates it.', thing: item('key', 'Login on a label: demo / demo', 'Easy for visitors. Easy for everyone else too.'), file: item('files', 'Demo data that is really real', 'Somebody copied real orders to make the demo look good. Made-up data would have done the job.') },
  'fin-01': { who: 'Grace Holloway, supplier payments', about: 'She sends the money. Criminals want to be on her screen more than almost anywhere.', thing: item('program', 'Online banking page', 'Large payments need two people to agree. That simple rule makes a theft much harder.'), file: prize('files', 'Payment run, Friday', 'A list of accounts and amounts. Change one line and the money goes elsewhere.') },
  'fin-02': { who: 'Pavel Dvorak, invoicing', about: 'He sends hundreds of invoices a week. If his mailbox is stolen, customers will trust the fakes.', thing: item('mail', 'Sent invoices, 5,300', 'An attacker can reply inside one of these real conversations. It is much harder to spot than a cold email.'), file: item('files', 'Invoice template', 'Clean, official and easy to copy.') },
  'fin-04': { who: 'Yusuf Demir, payroll', about: 'He pays everyone in the company. Around payday, his laptop is one of the most important machines here.', thing: item('screen', 'Payday countdown: 3 days', 'Attackers like deadlines. People under pressure pay faster and check less.'), file: prize('files', 'Payroll, 640 people', 'Names, salaries and bank accounts. A leak here hurts every colleague at once.') },
  'fin-05': { who: 'Margot Lindgren, head of finance', about: 'She can approve large payments. A fake message in her name could move a lot of money.', thing: item('mail', '"Please approve before noon"', 'Real requests and fake ones use the same words. A two-minute phone call tells them apart.'), file: prize('files', 'Year-end results, not yet public', 'Secret today and public next month. In between, it is worth stealing.') },
  'hrs-01': { who: 'Tamsin Boyle, hiring', about: 'She opens attachments from strangers all day, because that is how people apply for jobs.', thing: item('mail', '112 applications, all with attachments', 'You cannot tell her not to open files. You can make sure that opening one is safe.'), file: prize('files', 'Applications, last two years', 'Home addresses and work histories of people who never even worked here.') },
  'hrs-02': { who: 'Jonah Beck, benefits', about: 'He handles health plans and pensions. People tell him things they tell nobody else at work.', thing: item('program', 'Insurance portal', 'It belongs to another company. If they are breached, our people are affected too.'), file: prize('files', 'Benefits forms', 'Health and family details. Among the most private files in the office.') },
  'hrs-03': { who: 'Wanda Kisiel, training', about: 'She runs the security course. Good courses teach people to report quickly, and never shame them for a click.', thing: item('screen', 'Course: "Spot the fake email"', 'It helps. It cannot catch everything, so the machines have to do their part.'), file: item('files', 'Who has not finished the course', 'Helpful for reminders. An attacker might see a list of easier targets.') },
  'leg-01': { who: 'Arthur Penrose, contracts', about: 'He reads what others only sign. Many of his files belong to customers and are covered by promises.', thing: item('program', 'Document compare tool', 'It shows every change between two versions. Security people use the same idea to see what an intruder altered.'), file: prize('files', 'Dispute with a port, privileged', 'Letters between the company and its lawyers. The other side would love to read them.') },
  'leg-02': { who: 'Sofia Marchetti, customs papers', about: 'She sends forms to six countries. One wrong number and a container sits at the port for a week.', thing: item('screen', 'Customs portal, six countries', 'Each country has its own site and its own login. Six passwords are a good reason to use a password manager.'), file: prize('files', 'Passport copies for border checks', 'Needed for a day and dangerous for years. Delete them when the job is done.') },
  'itd-02': { who: 'Ruben Okafor, system administrator', about: 'He runs the servers. He has two accounts, a plain one for mail and a powerful one for work. The powerful one should stay off this laptop.', thing: prize('key', 'Domain administrator login, in memory', 'He used his powerful account here because it was quicker. Now it can be stolen here. Least privilege would keep it away.'), file: prize('files', 'Diagram of every server', 'Years of knowledge on one page. An intruder would save weeks.') },
  'itd-03': { who: 'Hana Sato, network administrator', about: 'She raises and lowers the bridges between the islands. Her settings decide who can reach what.', thing: prize('key', 'The build robot\'s key, in a script', 'She once fixed the build server and left its key in her notes. Keys belong in a vault.'), file: prize('files', 'Firewall rules, the bridge plans', 'It shows which bridges are up, which are down and which one was opened "for a day" last spring.') },
  'exe-02': { who: 'Marcus Vale, chief operating officer', about: 'He can stop or start almost anything in the company with one message. A fake message from him could as well.', thing: item('mail', 'Private mailbox', 'Plans, problems and decisions. Reading it quietly is worth more to a spy than breaking anything.'), file: prize('files', 'Plan for the new port, secret', 'Land prices rise when word gets out. That is why this file has a short reading list.') },
};

const DEPARTMENTS: Record<string, { room: string; about: string; tools: [Item, Item]; door?: Item }> = {
  Dispatch: {
    room: 'The dispatch desk', about: 'Trucks move when this desk says so.',
    tools: [
      item('program', 'Route planner', 'It talks to the orders app all day. If that server stops, this program can only show yesterday.'),
      item('pipe', 'Radio link to the trucks', 'Drivers get their stops through here. When it fails, the desk goes back to phone calls.')],
  },
  Sales: {
    room: 'The sales desk', about: 'Friendly to strangers, because strangers become customers.',
    tools: [
      item('program', 'Video call program', 'It has the camera and the microphone. It is one more program to keep up to date.'),
      item('program', 'Browser, 46 tabs open', 'Most work happens in here now. The browser remembers logins, so whoever controls it can be you.')],
  },
  Finance: {
    room: 'The finance desk', about: 'Money moves from here, so tricks are aimed here.',
    tools: [
      item('program', 'Orders app, finance view', 'The bills and payments side of the company system. This account cannot see payroll, and it should stay that way.'),
      item('program', 'Spreadsheet with macros', 'Macros are small programs inside a document. They save hours here, and they are also how fake invoices do their damage.')],
  },
  People: {
    room: 'The people desk', about: 'This team keeps private facts about everyone.',
    tools: [
      item('program', 'HR system window', 'The records live on the server island. This laptop is only a window, but a stolen window still shows the view.'),
      item('program', 'Document reader', 'It opens files from the outside every day. Keep it updated, because files can be built to attack the reader.')],
  },
  Legal: {
    room: 'The legal desk', about: 'Quiet work with loud consequences.',
    tools: [
      item('program', 'Contract library', 'Every agreement can be searched. That is great for lawyers and great for thieves.'),
      item('program', 'Digital signing tool', 'It signs papers in the company\'s name. Whoever can use it can make promises for the company.')],
  },
  IT: {
    room: 'The IT desk', about: 'A laptop with longer arms than most.',
    tools: [
      item('program', 'Admin toolbox', 'PowerShell and friends. They are the right tools for this job, and an intruder would use the very same ones.'),
      item('camera', 'Server health screen', 'All green is good. All green while the alarms are switched off is not.')],
    door: item('door', 'Path to the admin jump server', 'IT laptops may knock on the admin jump server. Other desks may not.'),
  },
  Leadership: {
    room: 'The leadership desk', about: 'Few files, and each one matters.',
    tools: [
      item('robot', 'AI assistant, always open', 'It reads whatever this person may read. If it is fooled, it is fooled with their access.'),
      item('program', 'Board meeting program', 'It holds the papers that only a few people should see.')],
  },
};

const OTHER_DESK: Desk = {
  who: 'A member of staff', about: 'An ordinary person with an ordinary job. Most attacks begin with somebody just like this.',
  thing: item('mail', 'Inbox', 'Work arrives here, and now and then so does trouble.'),
  file: prize('files', 'Work files', 'They may look dull. To somebody, they are worth stealing.'),
};

const BY_HOST: ReadonlyMap<string, Inside> = new Map(INSIDE.map((i) => [i.host, i]));

/** The interior of any building before the game touches it. */
function plain(hostId: string): Inside {
  const known = BY_HOST.get(hostId);
  if (known) return known;
  const desk = DESKS[hostId] ?? OTHER_DESK;
  const dept = DEPARTMENTS[HOST_BY_ID.get(hostId)?.dept ?? ''] ?? DEPARTMENTS.Dispatch;
  return {
    host: hostId,
    floors: [
      dept.door ? laptopDoors(webDoor, dept.door) : laptopDoors(),
      floor(dept.room, dept.about, item('person', desk.who, desk.about), desk.thing, ...dept.tools),
      floor('Files and memory', 'What this laptop is holding right now. Whoever controls the laptop can reach all of it.',
        desk.file,
        prize('key', 'This person\'s own login', 'It opens the shared folders, the mail and the AI assistant. Anyone holding it looks like this person.'),
        sharedAdmin, guard),
    ],
  };
}

// ---------------------------------------------------------------- how the game changes a room

/** An item with a note for the artist: how it should look now. Rooms without a game never have one. */
export type RoomItem = Item & { /** For a person: who the text talks about, so the figure can match. Missing when the text leaves it open. */ figure?: 'she' | 'he'; state?: 'mystery' | 'taken' | 'empty' | 'locked' | 'on' | 'off' };
export interface Room { host: string; floors: { name: string; about: string; items: RoomItem[] }[] }

const isLaptop = (id: string) => HOST_BY_ID.get(id)?.kind === 'workstation';

/** Which login each named item is, and where it hides. `left` means least privilege would have kept it away. */
interface Login { key: string; in: ('memory' | 'files')[]; left?: boolean }
const EVERY_LAPTOP: Record<string, Login> = {
  [sharedAdmin.name]: { key: 'local-admin', in: ['memory'], left: true },
  'This person\'s own login': { key: 'staff', in: ['memory'] },
};
const LOGINS: Record<string, Record<string, Login>> = {
  'fin-03': { 'Help desk login, left behind': { key: 'helpdesk', in: ['memory'], left: true }, 'Nadia\'s own login': { key: 'staff', in: ['memory'] } },
  'itd-01': { 'The help desk login': { key: 'helpdesk', in: ['memory'] } },
  'itd-02': { [DESKS['itd-02'].thing.name]: { key: 'domain-admin', in: ['memory'], left: true } },
  'itd-03': { [DESKS['itd-03'].thing.name]: { key: 'build-key', in: ['files'] } },
  'exe-01': { 'Helena\'s login': { key: 'staff', in: ['memory'] } },
  jump: {
    'Domain administrator login': { key: 'domain-admin', in: ['memory'] }, 'Help desk login': { key: 'helpdesk', in: ['memory'] },
    // The open session gives the login away, so it stays a mystery just as long.
    'Ruben Okafor, system administrator': { key: 'clue', in: ['memory'] } },
  dc: { 'Domain administrator accounts': { key: 'domain-admin', in: ['memory'] } },
  files: { 'IT scripts folder, with passwords inside': { key: 'service', in: ['files'] }, 'passwords_OLD_do_not_use.xlsx': { key: 'build-key', in: ['files'] } },
  'erp-app': { 'A password that programs use': { key: 'service', in: ['memory', 'files'] }, 'Administrator login from last month\'s repair': { key: 'domain-admin', in: ['memory'], left: true } },
  wms: { 'A password that programs use': { key: 'service', in: ['memory', 'files'] }, 'A contractor\'s account, still active': { key: 'contractor', in: [] } },
  vpn: { 'A contractor\'s login, two years old': { key: 'contractor', in: [] } },
  intranet: { 'Password in a settings file': { key: 'service', in: ['files'] } },
  'cloud-app': { 'The build robot\'s key': { key: 'build-key', in: ['files'] } },
  vault: { 'The master cloud key': { key: 'cloud-key', in: ['files'] } },
  build: { 'The master cloud key': { key: 'cloud-key', in: ['files'] } },
};
const loginAt = (host: string, name: string): Login | undefined => LOGINS[host]?.[name] ?? (isLaptop(host) ? EVERY_LAPTOP[name] : undefined);

const SHORT: Record<string, string> = {
  staff: 'office login', 'local-admin': 'laptop admin password', helpdesk: 'help desk login', 'domain-admin': 'domain administrator login',
  service: 'program password', 'build-key': 'build robot\'s key', 'cloud-key': 'master cloud key', contractor: 'old contractor login', 'port-login': 'port operator\'s login',
};
const OPENS: Record<string, string> = {
  staff: 'It opens the shared folders and the AI assistant.', 'local-admin': 'It opens every laptop that shares it.', helpdesk: 'It opens every laptop and the admin jump server.',
  'domain-admin': 'It opens nearly every office machine and server.', service: 'It opens the warehouse system, the orders app and the orders database.', 'build-key': 'It opens the build server.',
  'cloud-key': 'It opens cloud storage, the data warehouse and the key vault.', contractor: 'It opens the VPN gateway and the warehouse system.', 'port-login': 'It opens the terminal system and the readings archive in the port.',
};

/** The things worth copying out. */
const LOOT: Record<string, string> = {
  files: 'Customer contracts', 'erp-db': 'Every order since 2009', storage: 'Scanned delivery papers', data: 'Eleven years of shipping data', mail: 'All company mail, seven years', partner: 'Three years of old deliveries',
};

type Words = [name: string, about: string];
/** Items that stand for a defense, and what they look like when it is on, off, or when nobody can tell. */
interface Lock { hosts?: string[]; name: string; by: DefenseId; on: Words; off?: Words; unsure?: Words }
const LOCKS: Lock[] = [
  { name: guard.name, by: 'edr', on: ['The guard camera, switched on', 'It watches what programs do and tells the security desk within minutes. Password theft usually wakes it.'],
    off: ['A camera with no cable', 'It hangs on the wall and records nothing. Endpoint detection would connect it to the security desk.'],
    unsure: ['A camera, on or off', 'You cannot tell from here if anyone is watching.'] },
  { name: shareHatch.name, by: 'segmentation', on: ['The service hatch, shut to other laptops', 'Network segmentation closed it. One laptop can no longer reach through and steer another.'] },
  { hosts: ['jump', 'vpn'], name: 'Slot for a physical key', by: 'mfa', on: ['Second lock, wants a physical key', 'A password is not enough here. You also need the key in your hand, and a thief on the internet does not have it.'],
    off: ['Second lock, never fitted', 'The slot is there and nothing is in it. Right now a password alone opens this door.'],
    unsure: ['A second lock, maybe in use', 'You will only know when you try the door.'] },
  { hosts: ['backup'], name: 'Time lock', by: 'immutable-backups', on: ['Time lock, running', 'Nobody can change or delete a copy until its date comes up. That includes administrators.'],
    off: ['Time lock, switched off', 'An administrator login is enough to delete every copy in this room.'], unsure: ['Time lock, maybe running', 'You will only know when you try to delete something.'] },
  { hosts: ['mail'], name: 'Attachment test room', by: 'email-filtering', on: ['Attachment test room, in use', 'Every attachment is opened here first and watched. Most bad ones never reach a person.'],
    off: ['Attachment test room, dark', 'Email filtering is not switched on, so attachments go straight to people.'], unsure: ['A side room, maybe for testing', 'Some companies open attachments in here first. You cannot see if this one does.'] },
  { hosts: ['intranet'], name: 'Page software, three versions behind', by: 'patching', on: ['Page software, up to date', 'The old hole was closed within days of the fix coming out.'], unsure: ['Page software, age unknown', 'Staff sites are easy to forget at update time. You cannot tell if this one was.'] },
  { hosts: ['website'], name: 'Page builder and nine add-ons', by: 'patching', on: ['Page builder, fully updated', 'All nine add-ons got their fixes. The old tricks bounce off.'] },
  { hosts: ['cloud-app'], name: 'A software part with a known hole', by: 'patching', on: ['A software part, freshly fixed', 'It had a hole that became public months ago. Somebody made time to close it.'], unsure: ['A software part, age unknown', 'The portal is built from parts made by others. You cannot tell if this one missed a fix.'] },
  { hosts: ['patch'], name: 'The updater that forgot itself', by: 'patching', on: ['The updater, itself up to date', 'It updates everyone else, and somebody remembered to update it too.'], unsure: ['The updater, age unknown', 'It updates everyone else. Whether it updated itself is another question.'] },
  { hosts: ['soc'], name: 'Records from every building', by: 'logging', on: ['Records from every building, live', 'A copy of every record arrives here as it is written. Erasing the original no longer hides anything.'],
    off: ['Records pipe, not connected', 'Each machine keeps its own diary. An intruder who controls the machine can tear out pages.'], unsure: ['Records pipe, maybe connected', 'If it is, erasing a diary on one machine changes nothing.'] },
  { hosts: ['soc'], name: 'Response plan, printed', by: 'incident-response', on: ['Response plan, well worn', 'The team has rehearsed this. Everyone knows who decides, who calls and what comes first.'], off: ['Response plan, still a draft', 'Nobody has practiced it, so the first real try will be slow.'] },
  { hosts: ['partner'], name: 'Closed test room', by: 'vendor-risk', on: ['Closed test room, in use', 'Supplier updates wait here and are watched before any real machine gets them.'], off: ['Closed test room, full of boxes', 'Supplier updates go straight through. Nobody tries them first.'], unsure: ['A closed room at the back', 'It may be where they test supplier updates. The door is shut.'] },
  { hosts: ['assistant'], name: 'Approval button for a person', by: 'ai-guardrails', on: ['Approval button, switched on', 'Nothing leaves the company until a person presses it.'], off: ['Approval button, not connected', 'The assistant can send things out by itself. AI guardrails would connect this button.'], unsure: ['A button with no label', 'It may be there so that a person has to say yes. You cannot tell.'] },
  { hosts: ['vault'], name: 'Access list', by: 'cloud-permissions', on: ['Access list, one key for one door', 'Each program may ask for exactly one key, and each key opens one thing.'], off: ['Access list, very long', 'Many programs may ask for many keys. Tight cloud permissions would shorten it.'], unsure: ['Access list, turned to the wall', 'It says who may ask for which key. You cannot read it from here.'] },
  { hosts: ['storage'], name: 'Permissions from the first week', by: 'cloud-permissions', on: ['Permissions, narrowed down', 'Everyone sees only their own shelf now, and so does the assistant.'], unsure: ['Permissions, unread', 'They say who may open what. You have not seen them.'] },
  { hosts: ['tos'], name: 'Guard post at the port bridge', by: 'ot-segmentation', on: ['Guard post, with a guard in it', 'Nobody crosses to the port without a reason and a booked time. The watched crossing is the only one.'],
    off: ['Guard post, empty chair', 'It was planned when the port was built. A guarded port bridge would put someone in the chair.'], unsure: ['Guard post with dark windows', 'Somebody may be sitting in there. You will know when you try to cross.'] },
  { hosts: ['tos'], name: 'Box of clipboards and radios', by: 'paper-plan', on: ['Clipboards and radios, well used', 'The port has practiced a day without screens. It is slow, and the ships still get loaded.'],
    off: ['Clipboards, still in plastic', 'Someone bought them years ago. Nobody has practiced with them.'], unsure: ['A box marked "just in case"', 'If they have practiced with what is inside, a stopped system hurts them less.'] },
  { hosts: ['historian'], name: 'Slot for a write lock', by: 'immutable-backups', on: ['Write lock, closed', 'The spare copy cannot be changed or deleted by anyone until next month.'],
    off: ['Write lock, never fitted', 'Anyone who gets into this archive could delete the spare copy.'], unsure: ['A slot that may hold a lock', 'You will only know when you try to delete something.'] },
  { hosts: ['scada'], name: 'List of allowed programs', by: 'app-allowlisting', on: ['List of allowed programs, enforced', 'Eleven programs may run here. Anything else is refused, whoever asks.'],
    off: ['List of allowed programs, a draft', 'Someone wrote it down, and nobody switched it on. Any program may still run.'], unsure: ['A list pinned to the wall', 'It names programs. You cannot tell if anyone enforces it.'] },
  { hosts: ['eng'], name: 'Shelf of approved software', by: 'app-allowlisting', on: ['Shelf of approved software, locked', 'Six programs may run here, and nothing else starts.'],
    off: ['Shelf of software, wide open', 'Anything can be installed here. A list of approved programs would close the shelf.'], unsure: ['Shelf of software', 'It may be locked. You cannot tell from here.'] },
];
/** Defenses that put something new in the room. */
const approved = item('vault', 'Locked cabinet of approved programs', 'Only programs in here may run. A booby-trapped document asks for something else and gets nothing.');

/** What a valuable thing is good for when this story has no use for it. */
const USE: Partial<Record<ItemKind, string>> = {
  files: 'A thief could sell this or threaten to publish it. It is not what you came for this time.', key: 'It opens a door that you do not need this time.', program: 'You could do harm with it, and it would not bring you closer to your goal.',
  mail: 'A patient spy would read it for weeks. You are after something else.', vault: 'Worth a lot to the right buyer, and not part of this job.', person: 'This person\'s access could be borrowed. This time there is an easier way.', screen: 'It tells you where the weak spots are, and there is nothing here to take.',
};
const KEEP: Partial<Record<ItemKind, string>> = {
  files: 'If this machine falls, these files fall with it.', key: 'Whoever holds this machine can take it.', program: 'In the wrong hands it works just as well.', mail: 'Anyone who controls this machine can read it.', vault: 'It is as safe as the machine around it.', person: 'The access of this person is worth protecting.', screen: 'An intruder would read it with interest.',
};

const MYSTERIES = ['Something is glowing in here', 'Something else is glowing', 'A glow behind the first one', 'One more glow at the back', 'A faint glow in the corner', 'A glow under the table', 'The last glow in the room'];
const prefixed = (word: string, name: string) => (`${word}: ${name}`.length <= 48 ? `${word}: ${name}` : name);

/**
 * The interior of any building. Without a state it is the building on an ordinary day. With one, it shows what the game
 * did to it, as far as this player knows. Items never change places, so a position stays valid whatever happens.
 */
export function insideOf(hostId: string, state?: RoomState): Room {
  const room = furnish(hostId, state);
  for (const f of room.floors) for (const x of f.items) if (x.kind === 'person' && !x.state) { const w = x.about.match(/\b(she|her|he|his|him)\b/i)?.[1].toLowerCase(); if (w) x.figure = w === 'she' || w === 'her' ? 'she' : 'he'; }
  return room;
}
function furnish(hostId: string, state?: RoomState): Room {
  const base = plain(hostId);
  if (!state) return base;
  const has = new Set(state.defenses ?? []), taken = new Set(state.taken ?? []), seen = new Set(state.seen ?? []), found = new Set(state.found ?? []), attacker = !state.staff;
  let glow = 0;
  const mystery = (kind: ItemKind): RoomItem => ({ kind, name: MYSTERIES[Math.min(glow++, MYSTERIES.length - 1)], about: state.outside ? 'You cannot see what it is from out here. Get into this machine first.' : 'You have not searched this machine yet, so you do not know what it is.', prize: true, state: 'mystery' });
  const hook = (key: string, about: string): RoomItem => ({ kind: 'key', name: `Empty hook: ${SHORT[key]}`, about, state: 'empty' });

  const change = (x: Item): RoomItem => {
    const login = loginAt(hostId, x.name);
    if (login) {
      const { key } = login;
      if (key === 'contractor') return contractor(x);
      if (taken.has(key)) {
        if (state.changed?.includes(key)) return { kind: x.kind, name: prefixed('Worthless now', SHORT[key]), about: 'It was stolen from here. Then the password was changed, so the stolen copy opens nothing.', state: 'empty' };
        return { kind: x.kind, name: `Taken: ${SHORT[key]}`, about: `${attacker ? 'You have a copy of this now.' : 'The intruder has a copy of this now.'} ${OPENS[key]}`, prize: true, state: 'taken' };
      }
      if (login.left && has.has('least-privilege')) return hook(key, key === 'local-admin' ? 'Least privilege gave every laptop its own admin password, so there is no shared one to find here.' : 'Least privilege keeps powerful logins off machines like this, so nothing was left behind.');
      if (attacker) {
        if (state.unsearched || !login.in.some((w) => seen.has(w))) return mystery(x.kind);
        if (key !== 'clue' && !found.has(key)) return hook(key, 'You looked. There is nothing here that you can use.');
      } else if (login.left && key === 'helpdesk') {
        return { kind: 'key', name: 'A hook nobody has checked', about: 'When IT repairs a laptop, their login can stay behind in memory. Least privilege would make sure that it does not.', state: 'off' };
      }
      return x;
    }
    if (LOOT[hostId] === x.name && state.copied) return { ...x, name: prefixed('Copied', x.name), about: 'You have packed a copy of this. The original is still here, so nobody has missed it.', state: 'taken' };
    if (hostId === 'partner' && state.cleared && x.name === LOOT.partner) return { kind: 'files', name: 'Empty shelves, wiped clean', about: 'Old deliveries are moved away as soon as they are picked up. There is nothing left to steal here.', state: 'empty' };
    if (hostId === 'historian' && state.backups === 'gone' && x.kind === 'vault') return { kind: 'vault', name: 'Empty safe: the spare copy', about: 'The spare copy of the terminal system was deleted. If the port stops now, it has to be rebuilt from nothing.', state: 'empty' };
    if (hostId === 'backup' && x.kind === 'vault') {
      if (state.backups === 'gone') return { kind: 'vault', name: prefixed('Empty shelf', x.name), about: 'The copies that stood here were deleted. There is nothing to rebuild from.', state: 'empty' };
      if (state.backups === 'offline' && x.prize) return { ...x, name: 'One full copy, locked in a cupboard', about: 'It is unplugged from everything. No password in the world can reach it.', state: 'on' };
    }
    const lock = LOCKS.find((l) => l.name === x.name && (!l.hosts || l.hosts.includes(hostId)));
    if (lock) {
      const on = has.has(lock.by), words = on ? lock.on : state.certain ? lock.off : lock.unsure;
      return words ? { kind: x.kind, name: words[0], about: words[1], state: on ? 'on' : state.certain ? 'off' : 'mystery' } : x;
    }
    if (attacker && state.unsearched && x.prize) return mystery(x.kind);
    // Something worth stealing that no move touches still deserves a reason.
    return x.prize && !touched(hostId).has(x.name) ? { ...x, about: `${x.about} ${attacker ? USE[x.kind] ?? USE.files : KEEP[x.kind] ?? KEEP.files}` } : x;
  };
  /** Nobody has compared the list with who works here, until somebody does. */
  const contractor = (x: Item): RoomItem => {
    if (attacker ? taken.has('contractor') : state.oldLogin === 'found') return attacker ? { kind: x.kind, name: 'Yours: the forgotten contractor login', about: `The company never closed it. ${OPENS.contractor}`, prize: true, state: 'taken' } : x;
    if (state.oldLogin === 'closed') return hook('contractor', 'It belonged to someone who left two years ago. It was closed, and nobody missed it.');
    if (attacker) return mystery(x.kind);
    return state.oldLogin === 'tidy' ? { kind: x.kind, name: 'The account list, checked', about: 'Every login on it belongs to someone who works here.', state: 'on' }
      : { kind: x.kind, name: 'The account list, 212 names', about: 'Nobody has compared it with the people who still work here. A name that matches nobody is an open door.', state: 'off' };
  };

  const floors = base.floors.map((f) => ({ name: f.name, about: f.about, items: f.items.map(change) }));
  const put = (at: number, x: RoomItem) => { if (floors[at].items.length < 5 && !floors.some((f) => f.items.some((y) => y.name === x.name))) floors[at].items.push(x); };
  const zone = HOST_BY_ID.get(hostId)?.segment, guarded = base.floors.some((f) => f.items.includes(guard));
  if (has.has('edr') && !guarded && (zone === 'office' || zone === 'core')) put(0, { ...change(guard) });
  if (has.has('app-allowlisting') && isLaptop(hostId)) put(1, { ...approved, state: 'on' });
  // A repaired laptop can hold more than its room lets on.
  const last = floors.length - 1, listed = new Set(base.floors.flatMap((f) => f.items.map((x) => loginAt(hostId, x.name)?.key)));
  for (const key of taken) if (SHORT[key] && !listed.has(key)) put(last, state.changed?.includes(key)
    ? { kind: 'key', name: prefixed('Worthless now', SHORT[key]), about: 'It was stolen from here. Then the password was changed, so the stolen copy opens nothing.', state: 'empty' }
    : { kind: 'key', name: `Taken: ${SHORT[key]}`, about: `${attacker ? 'You found this here and kept a copy.' : 'The intruder found this here and has a copy.'} ${OPENS[key]}`, prize: true, state: 'taken' });

  if (state.locked && hostId !== 'backup') for (const f of floors) f.items = f.items.map((x) => (x.state === 'mystery' || x.state === 'empty' || !['files', 'vault', 'mail'].includes(x.kind) || x.name === approved.name ? x
    : { ...x, name: prefixed('Locked', x.name), about: 'Scrambled by the ransomware. It opens only with the attacker\'s key, or by starting again from a clean copy.', state: 'locked' }));
  return { host: base.host, floors };
}

// ---------------------------------------------------------------- finding things in a room

export type Spot = 'memory' | 'files' | 'loot' | 'door' | 'guard' | 'person' | 'mail' | 'orders' | 'backups' | 'update' | 'support' | 'hole' | 'voicemail' | 'trap' | 'names' | 'robot' | 'pipe' | 'account' | 'lock' | 'screen' | 'program' | 'vault';
const NAMED: Partial<Record<Spot, Record<string, string>>> = {
  loot: LOOT, orders: { dc: 'Group Policy, rules for every machine', patch: 'The delivery queue' }, backups: { backup: 'Last night\'s copies, 11 servers' }, lock: { backup: 'Time lock' },
  update: { partner: 'Supplier update, signed and sealed', patch: 'The delivery queue' }, support: { partner: 'Supplier support login' },
  hole: { intranet: 'Page software, three versions behind', website: 'Page builder and nine add-ons', 'cloud-app': 'A software part with a known hole', patch: 'The updater that forgot itself' },
  voicemail: { 'itd-01': 'Voicemail: "I lost my security key"' }, trap: { files: 'Finance folder' }, names: { dc: 'Password records for the whole company' },
  robot: { assistant: 'The assistant itself' }, account: { vpn: 'A contractor\'s login, two years old' },
};
const KIND: Record<Spot, ItemKind[]> = {
  memory: ['key'], files: ['files'], loot: ['files', 'vault'], door: ['door'], guard: ['camera', 'door'], person: ['person', 'door'], mail: ['mail', 'person', 'door'], orders: ['program'], backups: ['vault'], update: ['program'],
  support: ['person'], hole: ['program'], voicemail: ['mail', 'person'], trap: ['files'], names: ['vault'], robot: ['robot'], pipe: ['pipe', 'door'], account: ['person', 'key'], lock: ['key'], screen: ['screen', 'program', 'door'], program: ['program', 'screen', 'door'], vault: ['vault', 'files', 'door'],
};
/** Names of the things that moves point at in a room. */
const touchedIn = new Map<string, Set<string>>();
function touched(hostId: string): Set<string> {
  let names = touchedIn.get(hostId);
  if (!names) {
    const base = plain(hostId);
    names = new Set(base.floors.flatMap((f) => f.items.map((x) => x.name)).filter((n) => loginAt(hostId, n) || Object.values(NAMED).some((by) => by?.[hostId] === n)));
    touchedIn.set(hostId, names);
  }
  return names;
}
const spots = new Map<string, { room: string; floor: number; item: number } | undefined>();

/** Where in a room something is. The answer fits insideOf for the same machine, whatever its state. */
export function spotIn(hostId: string, what: Spot): { room: string; floor: number; item: number } | undefined {
  const id = `${hostId}:${what}`;
  if (!spots.has(id)) {
    const all = plain(hostId).floors.flatMap((f, floor) => f.items.map((x, i) => ({ x, at: { room: hostId, floor, item: i } })));
    const order = ['domain-admin', 'helpdesk', 'service', 'cloud-key', 'build-key', 'staff', 'local-admin'];
    const login = what === 'memory' || what === 'files' ? all.map((q) => ({ ...q, l: loginAt(hostId, q.x.name) })).filter((q) => q.l?.in.includes(what)).sort((a, b) => (order.indexOf(a.l!.key) + 99) % 99 - (order.indexOf(b.l!.key) + 99) % 99)[0] : undefined;
    const named = all.find((q) => q.x.name === NAMED[what]?.[hostId]);
    spots.set(id, (login ?? named ?? KIND[what].map((k) => all.find((q) => q.x.kind === k)).find(Boolean))?.at);
  }
  const at = spots.get(id);
  return at && { ...at };
}

/** The first name of whoever sits here, or nothing for a shared laptop. */
export function personAt(hostId: string): string | undefined {
  const p = isLaptop(hostId) ? plain(hostId).floors.flatMap((f) => f.items).find((x) => x.kind === 'person')?.name : undefined;
  return !p || hostId === 'dsp-04' || hostId === 'sal-05' ? undefined : p.split(' ')[0];
}
