/** A short explanation for every small word the game shows without room to explain it. Loaded on demand. */

export interface Tag {
  id: string;
  /** The word or phrase the player sees. */
  name: string;
  /** One or two short sentences: what it means. */
  what: string;
  /** One sentence: why it matters, in play or in real life. */
  why?: string;
  /** Id of a lesson in lessons.ts that tells more. */
  lesson?: string;
}

const tag = (id: string, name: string, what: string, why: string, lesson?: string): Tag => ({ id, name, what, why, ...(lesson ? { lesson } : {}) });

const PLAY: Tag[] = [
  tag('red-team', 'Red team', 'People who attack a company on purpose, with its permission, to find the weak spots. In this game the red team plays the real criminal.', 'A company that has seen its own weak spots can fix them before somebody else finds them.'),
  tag('blue-team', 'Blue team', 'The people who defend a company. They set up protection, watch for trouble and clean up after a break-in.', 'The attacker needs one way in, but once inside every step is a chance for the blue team to notice.', 'incident-response'),
  tag('level:guided', 'Guided', 'The easiest level. You get a hint at every step and more points to spend.', 'Start here if the words are new to you.'),
  tag('level:standard', 'Standard', 'The normal level. There are no hints, and false alarms come more often.', 'You have to decide for yourself which clue matters.'),
  tag('level:expert', 'Expert', 'The hardest level. The other side reacts faster, and as a defender you have fewer points to spend.', 'Small mistakes cost more here, so think about the order of your moves.'),

  tag('minutes', 'Minutes', 'How long a move takes on the clock inside the game. The other side keeps working during that time.', 'A slow and careful move can be right, but only if you can afford the wait.'),
  tag('clock', 'The clock', 'Time since the day began, in hours and minutes. It is game time, not real time.', 'The hours between a break-in and the moment someone notices decide how bad it gets.'),
  tag('ends:attacker', 'When it ends', 'At this hour a full check of every machine begins, and it finds whatever you left behind. Reach your goal before that.', 'Lying low brings suspicion down, but it uses up this time.', 'threat-hunting'),
  tag('ends:defender', 'When it ends', 'Hold out until this hour, and outside experts arrive and you have won. While a big door stays shut, this hour moves back.', 'You lose if the attackers reach their goal, or if too much work is lost, and the game warns you twice before that.', 'incident-response'),
  tag('points', 'Points', 'Your budget before the attack. Each defense costs points, and you cannot buy them all.', 'Real companies choose too, so spend where this attack would hurt most.'),

  tag('noise:0', 'Silent', 'This move leaves almost nothing to notice. The chance of an alarm is tiny, but it is never zero.', 'Reading and waiting look like normal life, which is why quiet intruders can stay for weeks.', 'threat-hunting'),
  tag('noise:1', 'Quiet', 'This move leaves small traces. Someone who is watching closely may see it.', 'One quiet step is easy to miss, but many of them in a row still add up.'),
  tag('noise:2', 'Noticeable', 'This move looks unusual to security tools. Expect an alarm about half of the time, and more often in a well-guarded company.', 'It is often faster, so ask yourself whether the time you save is worth the attention.', 'edr'),
  tag('noise:3', 'Loud', 'This move is very likely to raise an alarm. Sending out large amounts of data and locking files are examples.', 'Attackers keep loud steps for the end, so a defender wants to catch them before that.', 'T1486'),

  tag('heat', 'The suspicion meter', 'It shows how close the security team is to catching the attacker, from 0 to 100. Every move adds to it, loud and clumsy ones the most, and lying low usually brings it down.', 'From 35 somebody looks into it, from 60 they lock machines, and at 100 you are caught.', 'edr'),
  tag('time-left', 'Time left', 'The minutes until the attack is certain to be found. Waiting lowers suspicion, but it uses up this time.', 'Every extra hour inside is another hour in which somebody might look.', 'threat-hunting'),
  tag('uptime', 'Work running', 'The share of normal company work that still gets done. It drops when machines are locked by an attacker or switched off by you.', 'A company that switches everything off is safe from the attacker, but it is also closed.', 'network-isolation'),
  tag('disruption:0', 'Stops no work', 'Nobody in the company notices this move. Looking and asking questions belong here.', 'Checking first is cheap when nothing urgent is happening.'),
  tag('disruption:1', 'Slows some work', 'A few people have to wait or do their job another way.', 'It is a small price when you have good reason to think a machine is in the wrong hands.', 'network-isolation'),
  tag('disruption:2', 'Stops a team', 'Whole teams cannot do their job until you undo this.', 'Do it when the danger is real, and undo it as soon as things are clean.', 'network-isolation'),
  tag('disruption:3', 'Stops a lot of work', 'A large part of the company stands still. This is an emergency brake.', 'Use it when the alternative is losing everything, because every minute of it costs work.', 'network-isolation'),
];

const STATUS: Tag[] = [
  tag('status:healthy', 'Working normally', 'Nothing is known to be wrong with this machine. For a defender it means no proof of trouble, not proof of safety.', 'A careful intruder can sit in a machine that looks fine.', 'threat-hunting'),
  tag('status:suspicious', 'Something looks wrong here', 'There is an open alarm about this machine, or clues on another machine point to it. Nobody has checked yet.', 'It may be nothing, so find out before you stop someone\'s work.', 'incident-response'),
  tag('status:compromised', 'The attacker is inside', 'Someone else can use this machine. Security people call it compromised.', 'They can use it to steal logins and to reach the next machine.', 'lateral-movement'),
  tag('status:isolated', 'Cut off from the network', 'The machine is switched on but can talk to nobody. It was done on purpose to stop an intruder.', 'The intruder loses their line to it, and the clues inside stay safe.', 'network-isolation'),
  tag('status:encrypted', 'Encrypted and not working', 'The files are scrambled, and only someone with the secret key can read them. The machine is useless until it is rebuilt or restored.', 'This is what ransomware does, which is harmful software that locks files and asks for money.', 'ransomware'),
  tag('status:damaged', 'Some files are locked', 'Part of the machine still works, but some of its files are scrambled.', 'Walls and limited access often turn a disaster into damage like this.', 'segmentation'),
  tag('status:unknown', 'Not found yet', 'The attacker has not discovered this machine. Only the red team sees this, because an intruder starts without a map.', 'Looking around is one of the first things a real intruder does.', 'T1018'),
  tag('status:mine', 'You hold this machine', 'You can use this computer from far away, as if you sat in front of it. The person who works here usually does not notice.', 'Each machine you hold may give you logins, files or a path to the next one.', 'lateral-movement'),

  tag('access:none', 'No access', 'You know this machine exists, but you cannot use it yet.', 'You need a login that it accepts, or a hole that nobody has fixed.'),
  tag('access:user', 'An ordinary user', 'You can do what a normal employee can do here. You can open their files, but you cannot change how the computer works.', 'Good companies keep it at this level, so one stolen login does little harm.', 'least-privilege'),
  tag('access:admin', 'Full control', 'You are the administrator of this machine, the person who may change anything on it. You can read hidden secrets and switch protection off.', 'Attackers always look for this level, because it turns one machine into many.', 'least-privilege'),
];

const ALERTS: Tag[] = [
  tag('alert', 'Alert', 'A message from a security tool that says something unusual happened. It is a question, not an answer.', 'Many alerts have a harmless cause, and the real one looks much the same at first.', 'incident-response'),
  tag('severity:low', 'Low priority', 'The tool thinks this is probably minor. It only knows what kind of event it was, not whether an attacker did it.', 'Quiet intruders often show up only as low alerts, so do not ignore them forever.', 'threat-hunting'),
  tag('severity:medium', 'Medium priority', 'This kind of event is unusual and is sometimes part of an attack. Check it soon.', 'A strange login or a document that starts a program can be the first sign of a break-in.', 'incident-response'),
  tag('severity:high', 'High priority', 'This kind of event does serious harm if it is real. Look at it before the others.', 'Passwords being read or backups being deleted often come shortly before the worst part.', 'incident-response'),
  tag('alert:new', 'Not checked yet', 'Nobody has looked at this alert. You do not know whether it is real.', 'While it waits, a real intruder keeps moving.', 'incident-response'),
  tag('alert:confirmed', 'This is real', 'Someone checked and found proof of an intruder. Now it is time to act.', 'Knowing and doing nothing costs more than never having known.', 'network-isolation'),
  tag('alert:false-alarm', 'False alarm', 'Someone checked, and there was a harmless reason. No attacker was involved.', 'Too many of these make people stop reading alerts, and attackers count on that.', 'logging'),
  tag('alert:closed', 'Dealt with', 'This alert needs nothing more from you.', 'The machine behind it may still need cleaning before it goes back to work.'),
  tag('alert:urgent', 'Happening right now', 'The harm is going on at this moment. Cut the machine off first and ask questions later.', 'Files can be locked faster than anyone can finish checking.', 'network-isolation'),
];

const REPORT: Tag[] = [
  tag('grade', 'Your grade', 'A letter for how well you did, from S at the top to D. Winning matters most, and then how clean the win was.', 'The report shows the moments that decided it, so you can try again and do better.'),
  tag('grade:S', 'Grade S', 'The best grade. It asks for three things at once: a win with almost no harm or notice, clean work with your tools, and good choices.', 'Follow the advice and take your time with every tool, because hasty hands never earn it.'),
  tag('grade:A', 'Grade A', 'A strong win. Your choices were good and most of your work was clean.', 'Look in the report for the moment where a tool slipped or a choice was weak.'),
  tag('grade:B', 'Grade B', 'A solid win with ordinary work. Something was noticed, lost or left open along the way.', 'Steadier work with the tools often lifts a B to an A.'),
  tag('grade:C', 'Grade C', 'A messy win, or a good try. Clumsy work, weak choices or many open alerts cost points.', 'Slow down at the next tool, because one careful job saves two later ones.'),
  tag('grade:D', 'Grade D', 'It went wrong. The attacker got little done, or the defender lost something that is hard to get back.', 'Real teams learn the most from days like this, so read what decided it.', 'incident-response'),
  tag('report:machines-lost', 'Machines lost', 'Computers with locked files, plus computers where the intruder was still inside at the end.', 'Each one has to be wiped and rebuilt before anyone can trust it again.', 'incident-response'),
  tag('report:data-stolen', 'Data stolen', 'Yes means that a copy of company data left the building. The company still has its own copy.', 'A copy in the wrong hands cannot be called back, and backups do not help with that.', 'T1567.002'),
  tag('report:backups', 'Backups', 'Spare copies of the company\'s data. Safe means they survived, and gone means the attacker destroyed them.', 'With good copies a company can rebuild without paying for a key.', 'immutable-backups'),
  tag('report:work', 'Work kept running', 'How much of a normal day\'s work got done in spite of the attack. Locked machines and your own emergency measures both lower it.', 'Good defenders stop the attack and keep the company open.', 'incident-response'),
];

const KEYS: Tag[] = [
  tag('key:staff', 'An office worker\'s login', 'The name and password of one normal employee. It opens shared folders and the AI assistant.', 'It looks harmless, yet with it a stranger looks like a colleague.', 'T1078'),
  tag('key:local-admin', 'The laptop admin password', 'A password that gives full control of a laptop. It opens every laptop that uses the same one.', 'If all laptops share it, one stolen password opens them all.', 'T1021.002'),
  tag('key:helpdesk', 'The help desk login', 'The login of the people who fix computers. It opens every laptop and the admin jump server, the one door to the servers.', 'Help desk staff log in to many machines, so their login gets left behind in many places.', 'T1003.001'),
  tag('key:domain-admin', 'The domain administrator login', 'The strongest login in the company. A domain is the group of computers that trust one central server, and this login controls nearly all of them.', 'Whoever steals it can give orders to almost every machine at once.', 'T1078.002'),
  tag('key:contractor', 'A contractor\'s forgotten login', 'It belonged to someone who worked here for a while and left. Nobody closed it.', 'Nobody is around to say that the login was not theirs, so close accounts on the last day.', 'T1078'),
  tag('key:service', 'A password programs use', 'Programs log in to each other, just like people do. This password lets them reach the warehouse system, the orders app and the orders database.', 'It is often written in a file and rarely changed, and a program cannot tap a physical key.', 'T1552'),
  tag('key:build-key', 'The build robot\'s key', 'A digital key for the build server, the machine that turns code into finished software.', 'Whoever controls that machine can reach the powerful keys it uses.', 'T1552'),
  tag('key:cloud-key', 'The master cloud key', 'One digital key that opens cloud storage, the data warehouse and the key vault.', 'It works from anywhere in the world, so give each program a small key of its own instead.', 'cloud-permissions'),
  tag('key:token', 'A forged staff pass', 'After you log in, a system gives you a signed pass so you do not have to log in again. This one is made up, but mail and cloud storage believe its signature.', 'Changing passwords does not cancel it, because no password was used.', 'T1606.002'),
  tag('key:spare', 'An account you made yourself', 'A new login that the attacker created. It has an ordinary name and opens the VPN gateway, the door for people who work from home.', 'If defenders only change the stolen passwords, this door stays open.', 'T1136.002'),
  tag('key:port-login', 'A port operator\'s login', 'The login of someone who works in the container port. It opens the terminal system and the archive of machine readings.', 'It can carry an intruder from ordinary computers toward machines that move real things.', 'T1078'),
];

const PLACES: Tag[] = [
  tag('machine-code', 'Machine codes', 'Every laptop has a short code. The letters are the team, and the number is the laptop, so FIN-03 is the third laptop in finance.', 'Codes like this help IT find a machine quickly, and they tell an intruder which ones are interesting.', 'T1018'),
  tag('attack-id', 'MITRE ATT&CK number', 'MITRE ATT&CK is a free public list of methods seen in real attacks. Each method has a number such as T1566, and a part like .001 names a more exact version.', 'Security teams everywhere use the same numbers, so they know they mean the same thing.'),
  tag('island:office', 'Office island', 'The laptops of the staff. In a real company this is the office network.', 'Many attacks begin here, because people open mail and files all day.', 'phishing'),
  tag('island:core', 'Server island', 'The big shared computers that everyone depends on, such as files, orders and logins.', 'One lost laptop is a bad day, but a lost server can stop the whole company.', 'segmentation'),
  tag('island:edge', 'Harbor gate', 'The machines that face the internet. Mail, web visitors and people working from home arrive here first.', 'Anyone in the world can knock on these doors, so they need fixes first.', 'patching'),
  tag('island:cloud', 'Cloud platform', 'Computers and storage that the company rents from someone else and reaches over the internet.', 'There is no building to guard, so logins and permissions do the work of walls.', 'cloud-permissions'),
  tag('island:port', 'Container port', 'Computers that control real machines, such as cranes, gates and cold stores. Security people call this operational technology, or OT.', 'A mistake here can hurt people or spoil goods, which is worse than losing files.', 'segmentation'),
  tag('bridge', 'A bridge', 'A place where traffic crosses from one part of the network to another. A firewall stands there, which is a guard that decides what may pass.', 'With a wall between the parts, trouble on one side does not have to reach the other.', 'segmentation'),
  tag('bridge:up', 'The bridge is raised', 'Nothing can cross between these two parts of the network. Someone blocked the connection on purpose.', 'It stops an intruder from crossing, and it stops everyone else as well.', 'network-isolation'),
  tag('cable', 'A cable car', 'The connection between the company and its rented computers in the cloud.', 'Stopping it cuts the office off, but someone with a stolen cloud key can still come in from the internet.', 'T1078.004'),
];

const GROUPS: Tag[] = [
  tag('group:get-in', 'Get in', 'Moves that win the first machine. Attackers use fake mail, stolen logins and holes nobody has fixed.', 'It is only the beginning, because the first machine is rarely the one they want.', 'phishing'),
  tag('group:look-around', 'Look around', 'Moves that put more of the network on your map. An intruder starts almost blind.', 'You can only aim at what you have found.', 'T1018'),
  tag('group:steal', 'Steal', 'Moves that take logins or files from a machine you hold.', 'A stolen login often opens more doors than any clever trick.', 'T1003.001'),
  tag('group:spread', 'Move to another machine', 'Moves that use what you stole to reach the next computer. Security people call it lateral movement.', 'It leaves tracks on both machines, so it is a good moment to be caught.', 'lateral-movement'),
  tag('group:hide', 'Stay hidden', 'Moves that make you harder to find or harder to throw out.', 'They only work if nobody keeps a second copy of the records.', 'logging'),
  tag('group:finish', 'Finish the job', 'Moves that reach the goal, such as sending data out or locking files. Most of them are loud.', 'After these there is little left to hide.', 'T1486'),
  tag('group:investigate', 'Investigate', 'Moves that find out what is true. They take time and do not stop anyone\'s work.', 'A wrong guess can stop innocent people or let an intruder go.', 'threat-hunting'),
  tag('group:contain', 'Contain', 'Moves that stop an intruder from going further. They cut a machine off or make a stolen login useless.', 'Contain the problem first, then clean it.', 'network-isolation'),
  tag('group:recover', 'Recover', 'Moves that bring machines and work back. Make sure a machine is clean before you reconnect it.', 'If you bring back a dirty machine, the intruder comes back with it.', 'incident-response'),
  tag('group:prepare', 'Prepare', 'Choices you make before the attack begins.', 'A defense you buy today works later, while you are busy with something else.'),
  tag('group:wait', 'Wait', 'Let time pass and do nothing. Suspicion fades, and the clock keeps running.', 'Patience is a real tool for an attacker, which is why defenders also search when all is quiet.', 'threat-hunting'),
];

const DEFENSES: Tag[] = [
  tag('defense:mfa', 'Multi-factor login', 'You need a second proof besides your password, such as a physical key or your phone. In this game it guards the VPN gateway and the admin jump server.', 'A stolen password alone no longer opens those doors, but a careless help desk can still hand out a new key.', 'mfa'),
  tag('defense:segmentation', 'Network segmentation', 'The network is split into parts with guarded crossings. Laptops cannot control each other, and only IT reaches the door to the servers.', 'One lost laptop stays one lost laptop far more often.', 'segmentation'),
  tag('defense:edr', 'Endpoint detection', 'A program on every computer that watches for bad behavior, such as something reading stored passwords. It raises an alarm.', 'It only helps if someone answers the alarm.', 'edr'),
  tag('defense:least-privilege', 'Least privilege', 'Everyone gets only the access their job needs. Each laptop has its own admin password, and powerful logins stay off ordinary machines.', 'An intruder who takes one machine finds very little that opens the next.', 'least-privilege'),
  tag('defense:immutable-backups', 'Locked backups', 'Spare copies that nobody can change or delete until a set date, not even an administrator.', 'You can rebuild without paying, but this does not stop stolen files from being published.', 'immutable-backups'),
  tag('defense:email-filtering', 'Email filtering', 'Mail is checked before people see it. Attachments are opened in a safe room first.', 'Most bad files never reach a busy person, but a careful one can still get past.', 'email-filtering'),
  tag('defense:patching', 'Fast patching', 'A patch is a fix for a mistake in software. This team installs fixes within days.', 'Attackers read the same news about holes, so slow fixes leave doors open.', 'patching'),
  tag('defense:app-allowlisting', 'Approved programs only', 'Computers run only programs from an approved list. Everything else is refused.', 'A harmful file may be opened and still do nothing, because its program is not on the list.', 'app-allowlisting'),
  tag('defense:logging', 'Central logging', 'Logs are the diaries that computers keep. This sends a copy of each one to a single safe place.', 'Alarms become easier to judge, and wiping one machine no longer hides the story.', 'logging'),
  tag('defense:incident-response', 'A practiced plan', 'The team has written down who does what in an emergency, and has rehearsed it.', 'They act faster, stop less work, and call back before they reset a login.', 'incident-response'),
  tag('defense:vendor-risk', 'Supplier checks', 'A supplier\'s update is tried in a closed room before every machine gets it.', 'It catches many bad updates, but a patient one can lie still until the test is over.', 'vendor-risk'),
  tag('defense:ai-guardrails', 'AI guardrails', 'Limits around the AI assistant that are written in ordinary code. It has to ask a person before anything goes out.', 'An assistant can be fooled by words in an email, so the limit must not depend on its judgment.', 'ai-guardrails'),
  tag('defense:cloud-permissions', 'Tight cloud permissions', 'Each cloud key opens one thing, and the assistant can read only what its user may read.', 'A stolen key then costs you one shelf and not the whole warehouse.', 'cloud-permissions'),
  tag('defense:ot-segmentation', 'Guarded port bridge', 'The computers that move cranes and cool containers get their own guarded part of the network. The office cannot reach them directly.', 'Trouble in the office then stays in the office, and the port can keep working.', 'ot-segmentation'),
  tag('defense:emergency-patching', 'Emergency patching', 'When attackers start to use a new hole, the team acts within hours. They install the fix, or shield the program until a fix exists.', 'Once a hole is public, attackers look for everyone who still has it.', 'emergency-patching'),
  tag('defense:data-cleanup', 'Short storage', 'Files are removed as soon as nobody needs them any more.', 'Nobody can steal a file that is no longer there.', 'data-cleanup'),
  tag('defense:desk-checks', 'Help desk identity checks', 'The help desk proves who is asking before it resets a login. They call back on the number on file, or ask the person to come by.', 'The help desk can open any account, so a friendly voice must not be enough.', 'desk-checks'),
  tag('defense:phishing-resistant', 'Phishing-resistant sign-in', 'People log in with a key that checks the real address of the page. There is no code to type and no button to approve by mistake.', 'Fake login pages and endless prompts stop working.', 'phishing-resistant'),
  tag('defense:call-back', 'Call-back rule', 'Before an unusual payment, someone calls the boss or the supplier on a number they already have.', 'A face or a voice can be faked, but the thief does not control the number you already know.', 'call-back'),
  tag('defense:two-approvers', 'Second approver', 'A large payment needs a yes from two different people.', 'One person can be fooled or rushed, and a second pair of eyes often catches it.', 'two-approvers'),
  tag('defense:paper-plan', 'Paper plan for the port', 'The team can keep the most important work going with paper and phones while computers are off.', 'You can switch machines off without fear when work does not stop with them.', 'paper-plan'),
];

const HOSTS: Tag[] = [
  // Dispatch
  tag('host:dsp-01', 'DSP-01', 'The route planner\'s laptop. Most delivery companies have a desk that decides which truck goes where.', 'If it goes dark in the morning the trucks wait, and that pressure helps someone who wants a ransom.', 'ransomware'),
  tag('host:dsp-02', 'DSP-02', 'The laptop that follows trucks on the road. Real companies call this fleet tracking.', 'Where valuable cargo is right now is worth money to thieves.'),
  tag('host:dsp-03', 'DSP-03', 'The laptop that books drivers. It gets files from many small firms every day.', 'A fake booking request does not stand out among all the real ones.', 'T1566.001'),
  tag('host:dsp-04', 'DSP-04', 'The night shift desk, where several people use one shared login.', 'When everyone uses the same name, nobody can tell who did what.', 'logging'),
  tag('host:dsp-05', 'DSP-05', 'The desk that handles late deliveries. It gets urgent messages from upset people all day.', 'Fake messages often sound urgent, and here that seems normal.', 'phishing'),
  // Sales
  tag('host:sal-01', 'SAL-01', 'The laptop for new customers. Answering strangers is the job.', 'A first message from an unknown sender is welcome here, so a fake one is too.', 'phishing'),
  tag('host:sal-02', 'SAL-02', 'The laptop for contract renewals. It holds customer names, prices and end dates.', 'Someone who knows when a contract ends can send a very believable fake bill.', 'T1114'),
  tag('host:sal-03', 'SAL-03', 'The laptop that tracks deals in progress. It shows who may buy and at what price.', 'Rivals and fraudsters would both like to read next year\'s deals.'),
  tag('host:sal-04', 'SAL-04', 'The regional sales lead\'s laptop. It travels and connects from hotels and trains.', 'Odd login times and places are normal for this user, so a stolen login hides well.', 'T1078'),
  tag('host:sal-05', 'SAL-05', 'A shared laptop for showing the product to visitors. Nobody really owns it.', 'A machine without an owner misses its updates, and nobody notices when it acts strangely.', 'patching'),
  // Finance
  tag('host:fin-01', 'FIN-01', 'The laptop that pays suppliers. In a real company the online banking happens here.', 'Whoever can change one bank account number here can steer real money.'),
  tag('host:fin-02', 'FIN-02', 'The laptop that sends invoices to customers.', 'Customers trust bills that come from here, so a stolen mailbox makes perfect fakes.', 'T1114'),
  tag('host:fin-03', 'FIN-03', 'The laptop of the clerk who handles incoming bills. That job is called accounts payable.', 'Opening invoices is her work, so a fake invoice is the easiest thing to send her.', 'T1566.001'),
  tag('host:fin-04', 'FIN-04', 'The laptop that runs payroll, which means paying everyone who works here.', 'It holds bank details for all staff, and payday is a bad moment to lose it.'),
  tag('host:fin-05', 'FIN-05', 'The head of finance\'s laptop. She can approve large payments.', 'A message in her name can move a lot of money, so criminals study how she writes.', 'T1114'),
  // People
  tag('host:hrs-01', 'HRS-01', 'The hiring desk. It opens applications from people nobody here has met.', 'An attached resume is a perfect disguise for a harmful file.', 'T1204.002'),
  tag('host:hrs-02', 'HRS-02', 'The desk for health plans and pensions. It handles very private information.', 'Private details can be used for identity theft or to pressure people.', 'least-privilege'),
  tag('host:hrs-03', 'HRS-03', 'The desk that keeps training records, including the security course.', 'An intruder could learn who has not had the training yet and write to them first.', 'phishing'),
  // Legal
  tag('host:leg-01', 'LEG-01', 'The laptop for contract review. It holds agreements and secrets of the company and its customers.', 'Stolen contracts give an attacker something painful to threaten with.', 'T1560'),
  tag('host:leg-02', 'LEG-02', 'The laptop for customs papers, the forms that let goods cross a border.', 'Its forms go to many outside offices, so a harmful file from here would be trusted.', 'phishing'),
  // IT
  tag('host:itd-01', 'ITD-01', 'The help desk laptop. The person here resets passwords and repairs other computers from a distance.', 'Its login opens every laptop, so it is worth far more than an ordinary one.', 'T1566.004'),
  tag('host:itd-02', 'ITD-02', 'The laptop of the system administrator, the person who looks after the servers.', 'If a powerful login was ever used here, it may still be in memory for a thief to read.', 'T1003.001'),
  tag('host:itd-03', 'ITD-03', 'The laptop of the network administrator. This person decides which parts of the network may talk to each other.', 'Notes and scripts here can hold keys, and the settings here are the walls themselves.', 'T1552'),
  // Leadership
  tag('host:exe-01', 'EXE-01', 'The chief executive\'s laptop. Its mail is about plans, deals and problems.', 'Spies want to read it, and fraudsters want to write in her name.', 'T1114'),
  tag('host:exe-02', 'EXE-02', 'The chief operating officer\'s laptop. This person runs the company day to day.', 'People act quickly on his messages, so a fake one could do a lot of harm.', 'phishing'),

  // Servers
  tag('host:wms', 'Warehouse system', 'Knows where every pallet stands and what to load next. Large warehouses usually run on a program like this.', 'Without it nobody finds the goods, and old outside helpers often still have a login.', 'T1078'),
  tag('host:erp-db', 'Orders database', 'The store of every order, customer and price. A database is a very large, organized list that programs read from.', 'It is one of the most valuable things to steal, because so much sits in one place.', 'T1560'),
  tag('host:erp-app', 'Orders app', 'The program the whole company works in. Real companies call it an ERP system.', 'When it stops, almost every team stops with it.', 'ransomware'),
  tag('host:backup', 'Backup vault', 'Keeps nightly spare copies of every server.', 'Ransomware crews try to destroy it first, because a company with good copies does not need their key.', 'T1490'),
  tag('host:files', 'File server', 'Shared folders for every department. Nearly every office has one, or rents one.', 'It holds years of documents, and often a password that somebody wrote down.', 'T1552'),
  tag('host:dc', 'Domain controller', 'The server that knows every user and checks every login. It also hands out rules that the other machines follow.', 'Whoever controls it can log in as anyone, so attackers want it most.', 'domain-controller'),
  tag('host:hr-app', 'HR system', 'Holds staff records, addresses and pay.', 'Everything a thief needs to pretend to be an employee is in here.', 'least-privilege'),
  tag('host:soc', 'Security watch', 'Collects alarms and records from every machine. Real companies call the team behind it a security operations center, or SOC.', 'An intruder would love to read what the defenders know, or to make it go silent.', 'logging'),
  tag('host:jump', 'Admin jump server', 'The one door that administrators use to reach the servers. Everyone with power passes through it.', 'One door is easy to guard, but powerful logins collect behind it.', 'T1021.001'),
  tag('host:intranet', 'Intranet', 'A website that only staff can see, with news and forms.', 'It is easily forgotten when updates are due, and it stands right beside the important servers.', 'patching'),
  tag('host:patch', 'Update server', 'Hands out software and fixes to every computer. Each computer installs what it is sent.', 'An intruder who controls it can send their own program everywhere at once.', 'T1072'),
  tag('host:print', 'Print server', 'Sends labels and papers to the printers.', 'Nobody thinks about it, so an intruder could sit there for a long time.', 'patching'),

  // Edge
  tag('host:vpn', 'VPN gateway', 'The door for people who work from home. A VPN is a private tunnel through the internet into the company.', 'It has to face the whole world, and one stolen password may be enough to walk in.', 'T1133'),
  tag('host:mail', 'Mail gateway', 'Every email from outside arrives here first and can be checked.', 'It is the best place to stop a harmful file before a person sees it.', 'email-filtering'),
  tag('host:proxy', 'Web proxy', 'A checkpoint for web traffic. When someone in the office visits a website, the visit goes through here.', 'Stolen data and secret commands often try to leave this way, dressed as normal web traffic.', 'T1071.001'),
  tag('host:website', 'Public website', 'The pages that customers and everyone else can see.', 'It must be open to strangers, so an unfixed hole here is found quickly.', 'patching'),
  tag('host:partner', 'Partner gateway', 'The connection to outside companies such as suppliers, ports and customs offices.', 'If a trusted partner is broken into, the attacker may arrive through this door.', 'vendor-risk'),

  // Cloud
  tag('host:cloud-app', 'Customer portal', 'The website where customers log in to follow their shipments. It runs on rented computers.', 'It needs to reach customer data, so a hole in it can lead straight there.', 'patching'),
  tag('host:storage', 'Cloud storage', 'A huge rented cupboard for documents, scans and exports.', 'One wrong setting or one stolen key can open all of it to a stranger.', 'T1530'),
  tag('host:data', 'Data warehouse', 'Years of shipping data in one place, used for reports. It is a database and has no shelves.', 'It gathers information about every customer, so one theft is a very large one.', 'T1530'),
  tag('host:vault', 'Key vault', 'A safe for passwords and digital keys that programs need.', 'It is the right place for secrets, which also makes it a prize worth guarding.', 'T1552'),
  tag('host:assistant', 'AI assistant', 'A program that reads mail and files and answers questions from staff.', 'It also reads messages from strangers and may mistake their words for orders.', 'prompt-injection'),
  tag('host:build', 'Build server', 'Turns the code that developers write into finished software.', 'Harm added here travels inside a product that everyone trusts.', 'T1195.002'),

  // Port
  tag('host:tos', 'Terminal system', 'Plans which container goes on which ship and where each box stands. Real ports call it a terminal operating system.', 'Without it nobody knows where a box is, so the port soon stands still.', 'ransomware'),
  tag('host:scada', 'Control room', 'Screens that show and command the machines in the port. Engineers call this kind of system SCADA.', 'Someone who controls it can give orders to real machines, so it should be hard to reach from the office.', 'segmentation'),
  tag('host:historian', 'Readings archive', 'Stores every measurement the machines send, such as temperature and speed. Engineers call it a historian.', 'The office wants its numbers and the machines feed it, so it can become a stepping stone between the two.', 'segmentation'),
  tag('host:eng', 'Engineering station', 'The computer that engineers use to program the machines.', 'An intruder here could change what a machine does, and that is worse than watching it.', 'app-allowlisting'),
  tag('host:gate', 'Gate system', 'Reads license plates and decides which trucks may enter.', 'A thief could try to let the wrong truck in, and a stopped gate means a long line outside.'),
  tag('host:crane', 'Crane controller', 'A small, tough computer that moves a crane. Engineers call it a programmable logic controller, or PLC.', 'Machines like this can run for decades and often obey any order that reaches them, so guard the road to them.', 'segmentation'),
  tag('host:reefer', 'Cold store controller', 'Keeps food and medicine at the right temperature. A refrigerated container is called a reefer.', 'A few hours of wrong temperature can ruin the goods, even if no file is lost.'),
  tag('host:safety', 'Safety system', 'A separate system that stops a machine before someone gets hurt.', 'It is the last protection for people, so it should stand apart from everything else.', 'segmentation'),
];

export const TAGS: Tag[] = [...PLAY, ...STATUS, ...ALERTS, ...REPORT, ...KEYS, ...PLACES, ...GROUPS, ...DEFENSES, ...HOSTS];
export const tagById: ReadonlyMap<string, Tag> = new Map(TAGS.map((t) => [t.id, t]));
