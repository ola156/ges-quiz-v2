import Link from 'next/link';
import SiteHeader from '../components/SiteHeader';
import CodeBox from '../components/CodeBox';
import HelpLink from '../components/HelpLink';
import { PARTNER } from '../lib/brand';

export const dynamic = 'force-dynamic';

const CSS = `
.ld{display:grid;gap:0}
.ld-hero{display:grid;grid-template-columns:1.05fr .95fr;gap:48px;align-items:center;padding:40px 0 64px}
.ld-eyebrow{display:inline-block;font-size:.8rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--link)}
.ld-title{font-size:clamp(2.2rem,5.2vw,3.4rem);line-height:1.06;letter-spacing:-.03em;margin:10px 0 0;max-width:13em}
.ld-lede{margin:16px 0 0;max-width:36em;font-size:1.08rem;color:var(--on-dark-muted)}
.ld-cta{display:flex;flex-wrap:wrap;gap:10px;margin-top:22px}
.ld-note{margin:10px 0 0;font-size:.88rem;color:var(--on-dark-muted)}
.ld-code{margin-top:26px;max-width:440px;gap:12px}
.ld-code h2{margin:0;font-size:1.02rem;color:var(--ink)}
.ld-fine{font-size:.85rem;color:var(--muted)}

.ld-cbt{margin:0;border-radius:18px;overflow:hidden;background:var(--card);color:var(--ink);box-shadow:0 18px 50px rgba(54,36,241,.28);border:1px solid var(--line)}
.ld-bar{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 16px;background:#1e1b4b;color:#fff;font-size:.85rem;font-weight:600}
.ld-timer{font-variant-numeric:tabular-nums;padding:3px 12px;border-radius:99px;background:rgba(255,255,255,.14)}
.ld-tabs{display:flex;gap:6px;padding:10px 16px 0;flex-wrap:wrap}
.ld-tab{font-size:.78rem;font-weight:700;padding:5px 12px;border-radius:99px;background:var(--tint);color:var(--blue-dark)}
.ld-tab.on{background:var(--blue);color:#fff}
.ld-qbody{padding:14px 16px;display:grid;gap:10px}
.ld-qmeta{font-size:.78rem;color:var(--muted)}
.ld-q{font-weight:600;line-height:1.4}
.ld-opts{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.ld-opt{display:flex;gap:12px;align-items:center;padding:10px 12px;border:2px solid var(--line);border-radius:12px;font-size:.95rem}
.ld-opt b{display:grid;place-items:center;width:26px;height:26px;border-radius:8px;background:var(--tint);color:var(--blue-dark);font-size:.82rem}
.ld-opt.pick{border-color:var(--blue);background:var(--tint)}
.ld-opt.pick b{background:var(--blue);color:#fff}
.ld-pal{display:grid;grid-template-columns:repeat(10,1fr);gap:5px;padding:12px 16px 16px;border-top:1px solid var(--line)}
.ld-pal span{height:26px;border-radius:7px;display:grid;place-items:center;font-size:.72rem;font-weight:700;border:1.5px solid var(--line);color:var(--muted)}
.ld-pal .d{background:rgba(5,150,105,.14);border-color:var(--green);color:var(--green)}
.ld-pal .c{border:2px solid var(--blue);color:var(--blue-dark)}
.ld-pal .r{background:rgba(245,158,11,.16);border-color:#f59e0b;color:#b45309}

.ld-sec{padding:28px 0 52px}
.ld-h2{font-size:1.7rem;letter-spacing:-.02em;margin:0 0 8px}
.ld-sub{margin:0 0 24px;max-width:40em;color:var(--on-dark-muted)}
.ld-feats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
.ld-feat{display:grid;gap:6px;align-content:start;padding:20px;border-radius:16px;background:var(--card);color:var(--ink);border:1px solid var(--line)}
.ld-feat h3{margin:0;font-size:1.05rem;color:var(--ink)}
.ld-feat p{margin:0;font-size:.93rem;color:var(--muted)}
.ld-ico{display:grid;place-items:center;width:38px;height:38px;border-radius:10px;background:var(--tint);color:var(--blue-dark);font-weight:800}

.ld-steps{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:28px}
.ld-steps li{display:grid;gap:8px;align-content:start}
.ld-steps h3{margin:0;font-size:1.08rem;color:var(--head)}
.ld-steps p{margin:0;color:var(--on-dark-muted);max-width:30em}
.ld-n{display:grid;place-items:center;width:36px;height:36px;border-radius:50%;border:2px solid var(--ghost-line);color:var(--ghost-ink);font-weight:700}

.ld-aud{display:grid;grid-template-columns:1fr 1fr;gap:18px}
.ld-box{padding:28px;border-radius:22px;display:grid;gap:14px;align-content:start}
.ld-box h2{margin:0;font-size:1.35rem;letter-spacing:-.01em}
.ld-stu{background:var(--card);color:var(--ink);border:1px solid var(--line)}
.ld-stu h2{color:var(--ink)}
.ld-stu p{margin:0;color:var(--muted)}
.ld-tut{color:#fff;background:linear-gradient(135deg,#3624f1 0%,#6d5bf0 100%);box-shadow:0 10px 30px rgba(79,70,229,.25)}
.ld-tut h2{color:#fff}
.ld-tut p{margin:0;color:#e0e7ff}
.ld-list{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.ld-list li{padding-left:16px;position:relative;font-weight:600;font-size:.95rem}
.ld-list li::before{content:'';position:absolute;left:0;top:.6em;width:7px;height:7px;border-radius:50%;background:var(--blue)}
.ld-tut .ld-list li::before{background:#c7d2fe}
.ld-stu .ld-list li{color:var(--ink)}

.ld-final{display:grid;justify-items:center;text-align:center;gap:12px;padding:44px 20px;margin:12px 0 40px;border-radius:24px;background:var(--wash);border:1px solid var(--surface-line)}
.ld-final h2{margin:0;font-size:1.6rem;letter-spacing:-.02em}
.ld-final p{margin:0;max-width:34em;color:var(--on-dark-muted)}

.ld-foot{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding:20px 0 32px;border-top:1px solid var(--surface-line);font-size:.9rem;color:var(--on-dark-muted)}
.ld-foot a{color:var(--link);font-weight:600}
.ld-foot-l,.ld-foot-r{display:flex;gap:16px;align-items:center;flex-wrap:wrap}

@media(max-width:900px){
  .ld-hero{grid-template-columns:1fr;gap:32px;padding:24px 0 44px}
  .ld-feats,.ld-steps,.ld-aud{grid-template-columns:1fr}
}
`;

// What the study screen looks like. A drawing of the real thing, with made-up progress.
const SAMPLE_ROWS = [
  { n: '01', t: 'Atomic structure and bonding', s: '4 of 4 subtopics done', done: true },
  { n: '02', t: 'Acids, bases and salts', s: '2 of 5 subtopics done' },
  { n: '03', t: 'Rates of reaction', s: 'Not started' },
  { n: '04', t: 'Organic chemistry', s: 'Not started' },
];

const FEATURES = [
  { i: 'CBT', t: 'Practice like the real exam', d: 'A computer-based test screen with a timer, a question palette, and mark for review. For JAMB, use the real exam settings: four subjects, English compulsory.' },
  { i: 'St', t: 'Study the syllabus', d: 'Short lessons for each topic, then a quiz. Score 60% or more to tick it off, and pick up where you stopped.' },
  { i: 'Qb', t: 'A question bank', d: 'Browse every set of questions available for your exam and school, and start any course in one tap.' },
  { i: 'Fa', t: 'Your faculty and semester', d: 'University students see the courses for their faculty, level and semester, not a long list of everything.' },
  { i: 'Lb', t: 'Leaderboards', d: 'See how you rank in your courses and in JAMB practice, this week or all time.' },
  { i: 'Hi', t: 'History of every score', d: 'Quizzes, practice and lessons in one list, with your score and percentage, so you can see yourself improving.' },
];

export default function Landing() {
  return (
    <div className="lp ld">
      <style>{CSS}</style>
      <SiteHeader />

      <section className="ld-hero">
        <div>
          <span className="ld-eyebrow">JAMB, Post-UTME and university</span>
          <h1 className="ld-title">Practise like it is the real exam.</h1>
          <p className="ld-lede">
            Sit CBT-style practice, study the syllabus one short lesson at a time, and see every answer corrected with the reason.
            Made for Nigerian students.
          </p>
          <div className="ld-cta">
            <Link href="/sign-up?role=student" className="btn">Start your free trial</Link>
            <Link href="/sign-in" className="btn ghost">Sign in</Link>
          </div>
          <p className="ld-note">Free trial, then affordable plans. <a href="#study" style={{ color: 'var(--link)', fontWeight: 600 }}>See how study mode works</a>.</p>

          <div className="card ld-code">
            <h2>Have a code or a link from your tutor?</h2>
            <CodeBox />
            <p className="ld-fine">No account needed to take a quiz.</p>
          </div>
        </div>

        <figure className="ld-cbt" aria-label="Example of the practice screen">
          <div className="ld-bar"><span>Mock exam: Chemistry</span><span className="ld-timer">01:42:15</span></div>
          <div className="ld-tabs">
            <span className="ld-tab">English</span>
            <span className="ld-tab on">Chemistry</span>
            <span className="ld-tab">Physics</span>
            <span className="ld-tab">Biology</span>
          </div>
          <div className="ld-qbody">
            <span className="ld-qmeta">Question 12 of 40</span>
            <p className="ld-q">A characteristic of a mixture is that its components</p>
            <ul className="ld-opts">
              <li className="ld-opt"><b>A</b> are chemically bonded</li>
              <li className="ld-opt pick"><b>B</b> keep their properties</li>
              <li className="ld-opt"><b>C</b> have a fixed composition</li>
              <li className="ld-opt"><b>D</b> have a sharp melting point</li>
            </ul>
          </div>
          <div className="ld-pal" aria-hidden="true">
            {Array.from({ length: 20 }, (_, k) => {
              const n = k + 1;
              const cls = n === 12 ? 'c' : [3, 7, 15].includes(n) ? 'r' : n < 12 ? 'd' : '';
              return <span key={n} className={cls}>{n}</span>;
            })}
          </div>
        </figure>
      </section>

      <section id="features" className="ld-sec" aria-labelledby="feat-h">
        <h2 id="feat-h" className="ld-h2">Everything you need to prepare</h2>
        <p className="ld-sub">Practise, study, check your progress, and keep going every day.</p>
        <div className="ld-feats">
          {FEATURES.map((f) => (
            <div key={f.t} className="ld-feat">
              <span className="ld-ico" aria-hidden="true">{f.i}</span>
              <h3>{f.t}</h3>
              <p>{f.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="study" className="lp2-study" aria-labelledby="study-h">
        <div className="lp2-text">
          <span className="lp2-eyebrow">Study mode</span>
          <h2 id="study-h" className="lp2-h2">A syllabus you can actually finish.</h2>
          <p className="lp2-copy">
            Every subject is split into topics, and every topic into short subtopics. Read the summary cards,
            take the quiz, and score 60% or more to tick it off. Then move to the next one.
          </p>
          <ol className="lp2-points">
            <li>
              <span className="no">01</span>
              <strong>Cards first, quiz second</strong>
              <span className="d">Each subtopic opens with a few summary cards you can get through in minutes, so the quiz tests what you just read.</span>
            </li>
            <li>
              <span className="no">02</span>
              <strong>Corrections that explain</strong>
              <span className="d">A wrong answer shows you the right one and why it is right, not just a red mark.</span>
            </li>
            <li>
              <span className="no">03</span>
              <strong>It remembers where you stopped</strong>
              <span className="d">Your home page opens on the last subtopic you were reading. One tap and you are back in.</span>
            </li>
          </ol>
          <p className="lp2-cta"><Link href="/sign-up?role=student" className="lp2-go">Start studying free <span aria-hidden="true">&rarr;</span></Link></p>
        </div>

        <figure className="lp2-app" aria-label="Example of the study screen">
          <div className="lp2-app-bar"><span>Study / JAMB / Chemistry</span><span>Example</span></div>
          <div className="lp2-app-body">
            <h3>Chemistry</h3>
            <div className="lp2-app-sub"><span>12 of 38 subtopics done</span><span>32%</span></div>
            <div className="lp2-meter" aria-hidden="true"><span style={{ width: '32%' }} /></div>
            <ul className="lp2-rows">
              {SAMPLE_ROWS.map((r) => (
                <li key={r.n} className="lp2-row">
                  <span className="n">{r.n}</span>
                  <span className="t">{r.t}<small>{r.s}</small></span>
                  {r.done ? <span className="tick" aria-label="Done">&#10003;</span> : <span className="chev" aria-hidden="true">&rsaquo;</span>}
                </li>
              ))}
            </ul>
          </div>
          <div className="lp2-resume">
            <span className="l">Continue where you stopped</span>
            <strong>Acids, bases and salts</strong>
            <span className="s">Cards read, quiz next</span>
            <span className="go" aria-hidden="true">&rarr;</span>
          </div>
        </figure>
      </section>

      <section className="ld-sec" aria-labelledby="how">
        <h2 id="how" className="ld-h2">How it works</h2>
        <p className="ld-sub">Set up once, then practise whenever you like.</p>
        <ol className="ld-steps">
          <li>
            <span className="ld-n" aria-hidden="true">1</span>
            <h3>Create your account</h3>
            <p>Pick JAMB, Post-UTME or university. University students add their faculty, department, level and semester.</p>
          </li>
          <li>
            <span className="ld-n" aria-hidden="true">2</span>
            <h3>Study and practise</h3>
            <p>Read a lesson, take the quiz, then build a custom CBT practice from the subjects you choose, with the timer you want.</p>
          </li>
          <li>
            <span className="ld-n" aria-hidden="true">3</span>
            <h3>Track your progress</h3>
            <p>See your scores, your weak subjects and your place on the leaderboard on your dashboard.</p>
          </li>
        </ol>
      </section>

      <section className="ld-sec ld-aud" aria-label="Choose how you will use it">
        <div className="ld-box ld-stu">
          <h2>Studying on your own?</h2>
          <p>Make an account and tell us your exam. We show you the syllabus and questions that apply to you, and keep your place.</p>
          <ul className="ld-list">
            <li>Free trial, then affordable plans</li>
            <li>CBT practice with real exam settings</li>
            <li>Corrections that explain the answer</li>
          </ul>
          <Link href="/sign-up?role=student" className="btn">Create a student account</Link>
        </div>

        <div className="ld-box ld-tut">
          <h2>Teaching a class or running a centre?</h2>
          <p>Put the whole room in the same exam with one code. Your students never have to sign up.</p>
          <ul className="ld-list">
            <li>One code or link for the whole class</li>
            <li>Students pick their own subjects, JAMB style</li>
            <li>A server-side timer nobody can pause</li>
            <li>Your first session is free</li>
          </ul>
          <Link href="/sign-up?role=tutor" className="btn light">Create a tutor account</Link>
        </div>
      </section>

      <section className="ld-final" aria-label="Get started">
        <h2>Ready to start practising?</h2>
        <p>Create a free account and try everything during your trial.</p>
        <Link href="/sign-up?role=student" className="btn">Start your free trial</Link>
      </section>

      <footer className="ld-foot">
        <div className="ld-foot-l">
          <span>{PARTNER}</span>
          <HelpLink where="in-foot" />
        </div>
        <span className="ld-foot-r">
          <Link href="/sign-in">Sign in</Link>
          <Link href="/practice">Practice</Link>
        </span>
      </footer>
    </div>
  );
}