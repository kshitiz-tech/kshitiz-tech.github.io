import { createContext, useContext } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import scores from '../content/shiftguard.json';

// All views share the same navigation and path resolution, including subpath deployments.
const Page = createContext(null);
const navigation = { research: 'Research', work: 'Projects', about: 'About', now: 'Now' };
const filters = {
  All: () => true,
  'Machine learning': p => ['ML reliability', 'Statistical learning'].includes(p.group),
  'Data science': p => ['Data science', 'Statistical learning', 'ML reliability'].includes(p.group),
  Software: p => p.group === 'Software',
};

function Arrow({ external = false, back = false }) {
  const path = back ? 'M13 8H2m5-5L2 8l5 5' : external
    ? 'M3 13 13 3M4 3h9v9' : 'M2 8h11M8 3l5 5-5 5';
  return <svg className="arrow" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
    <path d={path} fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
}

function Link({ to, children, className, ...rest }) {
  const { prefix } = useContext(Page);
  const external = /^https:|^mailto:/.test(to);
  return <a className={className || 'text-link'} href={external ? to : prefix + to} {...rest}>
    {children} <Arrow external={external} />
  </a>;
}

function Header() {
  const { prefix, profile, resumes, page } = useContext(Page);
  const active = page.startsWith('project-') ? 'work' : page;
  return <header className="site-header wrap">
    <a className="mark" href={prefix || './'} aria-label={profile.initials + '. — ' + profile.name + ', home'}>
      {profile.initials}<span aria-hidden="true">.</span>
    </a>
    <nav aria-label="Main navigation">
      {Object.entries(navigation).map(([id, label]) => (
        <a key={id} href={prefix + id + '/'} aria-current={active === id ? 'page' : undefined}>{label}</a>
      ))}
    </nav>
    <details className="resume-menu">
      <summary className="header-resume">Résumé
        <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 6l5 5 5-5" stroke="currentColor" strokeWidth="1.5" fill="none"/></svg>
      </summary>
      <div className="resume-options">
        <p className="eyebrow">Download PDF</p>
        {resumes.map(resume => <a key={resume.file} href={prefix + resume.file} download>
          <span><strong>{resume.label}</strong><small>{resume.description}</small></span>
          <span aria-hidden="true">↓</span>
        </a>)}
      </div>
    </details>
  </header>;
}

function Footer() {
  const { profile, updated } = useContext(Page);
  return <footer className="site-footer wrap">
    <div><span>© {updated.slice(0, 4)} {profile.name}</span> <span>{profile.location}</span></div>
    <div className="links">
      <Link to={profile.github}>GitHub</Link>
      <Link to={profile.linkedin}>LinkedIn</Link>
      <Link to={'mailto:' + profile.email}>Email</Link>
    </div>
  </footer>;
}

function Portrait({ home = false }) {
  const { profile, prefix } = useContext(Page);
  return <figure className={home ? 'portrait home-portrait' : 'portrait about-portrait'}>
    <img className={home ? 'home-avatar' : undefined} src={prefix + 'assets/avatar_sketch_under_1mb.jpg'}
      alt={'Pencil sketch portrait of ' + profile.name} width="1254" height="1254" fetchPriority="high" />
    <figcaption className="home-motto">{profile.tagline}</figcaption>
  </figure>;
}

// Marks are decorative. Numerical results and the full comparison are also available as text.
function StudyMark({ kind }) {
  let mark;
  if (kind === 'drift') {
    const x = value => 10 + (value - .64) * 462;
    mark = <g stroke="currentColor">
      {[24, 54, 84].map(x => <path key={x} d={'M' + x + ' 3v53'} opacity=".17" strokeDasharray="2 3" />)}
      {scores.all.scores.slice(0, 6).map(({ metric, low, high, auc }, i) =>
        <g key={metric} transform={'translate(0 ' + (7 + i * 9) + ')'} color={i === 0 ? 'var(--accent)' : undefined}>
          <path d={'M' + x(low) + ' -3v6m0-3H' + x(high) + 'm0-3v6'} stroke="currentColor" strokeWidth="1.3" />
          <circle cx={x(auc)} r={i === 0 ? 3.6 : 2.7} fill="currentColor" stroke="none" />
        </g>)}
    </g>;
  } else if (kind === 'current') {
    mark = [32, 2].map((n, row) => <g key={n} transform={'translate(4 ' + (row ? 34 : 9) + ')'}>
      {Array.from({ length: 39 }, (_, i) =>
        <rect key={i} x={i * 2.67} width="1.85" height="17"
          fill={i < n ? (row ? 'var(--accent)' : 'currentColor') : 'var(--pale)'} />)}
    </g>);
  } else if (kind === 'lens') {
    mark = <g>
      <path d="M9 6H3v48h6m54 0h6V6h-6" fill="none" stroke="currentColor" strokeWidth="1.2" />
      {Array.from({ length: 64 }, (_, i) => <rect key={i} x={9 + i % 8 * 7} y={8 + Math.floor(i / 8) * 5.8}
        width="4.4" height="3.6" rx=".6" fill="currentColor" opacity={.18 + (i % 9 === 0 ? .72 : .26)} />)}
      <path d="M76 30h15m-5-5 5 5-5 5" stroke="currentColor" strokeWidth="1.4" fill="none"/>
      {[19, 30, 41].map(y => <circle key={y} cx="103" cy={y} r="3.8" fill="var(--accent)" />)}
    </g>;
  } else {
    const points = [[7, 26], [23, 8], [19, 46], [35, 28], [47, 50], [52, 15]];
    mark = <g stroke="currentColor" fill="none" strokeWidth="1.5" strokeLinejoin="round">
      <path d="M7 26 23 8 52 15 47 50 19 46 7 26 35 28 23 8M19 46 35 28 47 50M35 28 52 15" opacity=".68" />
      {points.map(([x, y]) => <circle key={x} cx={x} cy={y} r="3.9" fill={x === 35 ? 'var(--accent)' : 'var(--paper)'} />)}
      <path d="M57 30h14m-5-5 5 5-5 5" />
      <rect x="78" y="18" width="32" height="24" rx="2" />
      <path d="m79 20 15 12 15-12" stroke="var(--accent)" strokeWidth="2" />
    </g>;
  }
  return <svg className="study-mark" width="114" height="60" viewBox="0 0 114 60" aria-hidden="true">{mark}</svg>;
}

const subjects = ['drift', 'current', 'lens', 'publication'];

function Home() {
  const { profile, research } = useContext(Page);
  return <div className="home wrap" data-page="top">
    <section className="intro" aria-labelledby="intro-title">
      <div className="intro-heading">
        <p className="eyebrow">{profile.discipline}</p>
        <h1 id="intro-title">{profile.name}</h1>
      </div>
      <Portrait home />
      <div className="intro-copy">
        <p className="lead">{profile.intro}</p>
        <p>{profile.bio[0]}</p>
        <div className="links home-links">
          <Link to={'mailto:' + profile.email}>Email</Link>
          <Link to={profile.github}>GitHub</Link>
          <Link to={profile.linkedin}>LinkedIn</Link>
        </div>
      </div>
    </section>
    <section className="selections" aria-labelledby="selection-title">
      <div className="row-heading">
        <h2 id="selection-title">Selected research</h2>
        <Link to="research/">All research</Link>
      </div>
      {subjects.map(kind => {
        const study = research[kind];
        const href = study.projectId ? 'projects/' + study.projectId + '/' : study.url;
        return <article key={kind} className="selection">
          <StudyMark kind={kind} />
          <div>
            <div className="selection-title">
              <h3><a href={href}>{study.title}<Arrow external={!!study.url}/></a></h3>
              <span>{study.label}</span>
            </div>
            <p>{study.summary}</p>
          </div>
        </article>;
      })}
    </section>
    <div className="home-last">
      <Link to="work/">Explore all projects</Link>
      <Link to="now/">What I’m working on now</Link>
    </div>
  </div>;
}

function Research() {
  const { research, projects } = useContext(Page);
  const paper = research.publication;
  const { lens, drift, current } = research;
  const shift = projects.find(p => p.id === drift.projectId);
  return <div className="wrap page" data-page="research">
    <header className="page-heading">
      <p className="eyebrow">Research</p>
      <h1>{research.title}</h1>
      <p className="lead">{research.description}</p>
    </header>
    <div className="index-list">
      <article className="index-row research-entry" id="filter-then-verify">
        <p className="eyebrow">{paper.status}</p>
        <div><h2>{paper.title}</h2>
          <p className="paper-title">{paper.subtitle}</p>
          <p className="paper-authors">{paper.authors}</p>
          <p>{paper.description}</p>
          <div className="links">
            <Link to={paper.url}>Read the paper</Link>
            <Link to={paper.scholar_url}>Google Scholar</Link>
          </div>
        </div>
      </article>
      <article className="index-row research-entry" id="wmsv">
        <p className="eyebrow">{current.status}</p>
        <div><h2>{current.title} <em>· Measurement error</em></h2>
          <p>{current.description}</p>
          <div className="links">
            <Link to="projects/wmsv/">Explore the study</Link>
            <a className="text-link" href="../assets/Kshitiz_Neupane_Measurement_Error.pdf" download>One-page PDF ↓</a>
          </div>
        </div>
      </article>
      <article className="index-row research-entry" id="jacobian-scopes">
        <p className="eyebrow">{lens.status}</p>
        <div><h2>{lens.title} <em>· {lens.label}</em></h2>
          <p>{lens.description}</p>
          <p className="note">{lens.note}</p>
          <div className="links">
            <Link to={lens.url}>Read the notebook</Link>
            <Link to={lens.pr}>Pull request #2154</Link>
          </div>
        </div>
      </article>
      <article className="index-row research-entry" id="shiftguard">
        <p className="eyebrow">{drift.status}</p>
        <div><h2>{drift.title} <em>· Distribution shift</em></h2>
          <p>{drift.description}</p>
          <div className="links">
            <Link to="projects/shiftguard/">Compare the results</Link>
            <Link to={shift.url}>Source code</Link>
          </div>
        </div>
      </article>
    </div>
  </div>;
}

function Work() {
  const { projects } = useContext(Page);
  return <div className="wrap page" data-page="work">
    <header className="page-heading">
      <h1>Projects</h1>
      <p className="lead">I use these projects to test ideas on real data, from handwritten digits to Formula 1 race results.</p>
    </header>
    <div className="filters" role="group" aria-label="Filter projects" hidden>
      {Object.keys(filters).map(name => <button type="button" key={name} data-filter={name}
        aria-controls="project-list" aria-pressed={name === 'All'}>{name}</button>)}
      <span role="status">{projects.length} projects</span>
    </div>
    <div id="project-list">
      {projects.map(project => {
        const path = '../projects/' + project.id + '/';
        const action = ['shiftguard', 'wmsv'].includes(project.id) ? 'Explore study' : 'View project';
        const categories = Object.entries(filters).filter(([, matches]) => matches(project)).map(([label]) => label);
        return <article className="project" key={project.id} data-categories={categories.join('|')} id={'project-' + project.id}>
          <div className="thumb">
            <img alt={project.image_alt} src={'../' + project.image} loading="lazy" width="1000" height="650" />
          </div>
          <div>
            <p className="eyebrow">{project.category}</p>
            <h2><a href={path}>{project.name} <Arrow /></a></h2>
            <p>{project.description}</p>
            {project.id === 'f1' && <p className="note">{project.result}</p>}
            <div className="links">
              <Link to={'projects/' + project.id + '/'} aria-label={action + ', ' + project.name}>
                {action}
              </Link>
              {project.url && <Link to={project.url} aria-label={'Source code for ' + project.name}>Source code</Link>}
            </div>
          </div>
        </article>;
      })}
    </div>
  </div>;
}

function About() {
  const { profile, skills, education, experience } = useContext(Page);
  return <div className="wrap page" data-page="about">
    <div className="about-intro">
      <div className="bio">
        <h1>About me</h1>
        <p className="lead">{profile.bio[0]}</p>
        <p>{profile.about}</p>
        <p>{profile.personal}</p>
        <div className="links">
          <Link to={'mailto:' + profile.email}>{profile.email}</Link>
          <Link to={profile.linkedin}>LinkedIn</Link>
        </div>
      </div>
      <Portrait />
    </div>
    <div className="index-list">
      <section className="index-row">
        <h2 className="index-heading">Education</h2>
        <div>
          <h3>{education.institution}</h3><p>{education.degree}</p>
          <p className="note">{education.graduation} · GPA {education.gpa}</p>
          <p>{education.coursework}</p>
        </div>
      </section>
      <section className="index-row">
        <h2 className="index-heading">Experience</h2>
        <div className="experience">{experience.map(item =>
          <article key={item.role}>
            <h3>{item.role}</h3>
            <p>{item.organization}</p>
            <p className="note">{item.dates}</p>
            <p>{item.summary}</p>
          </article>)}
        </div>
      </section>
      <section className="index-row">
        <h2 className="index-heading">Tools I use</h2>
        <dl>{skills.map(skill => <div key={skill.label}><dt>{skill.label}</dt><dd>{skill.items}</dd></div>)}</dl>
      </section>
    </div>
  </div>;
}

function Now() {
  const { now, updated } = useContext(Page);
  const month = new Intl.DateTimeFormat('en-US', {month:'long', year:'numeric', timeZone:'UTC'}).format(new Date(updated));
  return <div className="wrap page" data-page="now">
    <header className="page-heading">
      <p className="eyebrow">Updated <time dateTime={updated}>{month}</time></p>
      <h1>What I’m working on</h1>
    </header>
    <div className="index-list">{now.map(item =>
      <article className="index-row now-item" key={item.title}>
        <p className="eyebrow">{item.label}</p>
        <div>
          <h2>{item.title}</h2><p>{item.description}</p>
          {item.projectId && <div className="links"><Link to={'projects/' + item.projectId + '/'}>Try the interactive example</Link></div>}
          {item.url && <div className="links"><Link to={item.url}>Read more</Link></div>}
        </div>
      </article>)}
    </div>
  </div>;
}

function Comparison({ project }) {
  return <section className="comparison" id="comparison" aria-labelledby="comparison-title">
    <p className="eyebrow">ShiftGuard · Benchmark results</p>
    <h2 id="comparison-title">Which drift measure best detects failure?</h2>
    <p>Maximum marginal Wasserstein distance ranked first overall. Split the results by dataset and the population stability index (PSI) takes the lead on two of the three.</p>
    <div className="scope-controls" role="group" aria-label="Choose a dataset" hidden>
      {Object.entries(scores).map(([key, set]) => <button key={key} type="button" aria-controls={'scope-' + key}
        aria-pressed={key === 'all'} data-scope={key}>{set.label}</button>)}
    </div>
    <span className="sr-only" role="status" id="scope-status"></span>
    {Object.entries(scores).map(([key, set]) => <div className="score-group" key={key} id={'scope-' + key}>
      <table>
        <caption>{set.label} · {set.windows.toLocaleString('en-US')} model evaluations</caption>
        <thead><tr>
          <th scope="col">Drift measure</th>
          <th scope="col" className="scale-heading"><span className="sr-only">Score and interval</span>
            <div aria-hidden="true"><span>0</span><span>0.5</span><span>1</span></div>
          </th>
          <th className="metric" scope="col">ROC-AUC</th>
          <th className="interval" scope="col">95% CI</th>
        </tr></thead>
        <tbody>
          {set.scores.map(({ metric, auc, low, high }) => <tr key={metric}>
            <th scope="row">{metric}</th>
            <td className="plot">
              <div aria-hidden="true">
                <span className="range" style={{left: low * 100 + '%', width: (high - low) * 100 + '%'}}></span>
                <span className="point" style={{left: auc * 100 + '%'}}></span>
              </div>
            </td>
            <td className="metric">{auc.toFixed(3)}</td>
            <td className="interval">{low.toFixed(3)}–{high.toFixed(3)}</td>
          </tr>)}
        </tbody>
      </table>
    </div>)}
    <p className="note">Seven measures produced finite scores. Raw KL divergence was infinite in every input window.</p>
    <p className="note">A score of 0.5 means chance ranking. Higher scores separate failing windows from healthy ones more reliably. I resampled entire sequences to estimate the intervals because observations in a sequence are correlated.</p>
    <div className="links"><Link to={project.url + '/blob/main/results/full/aggregate_summary.csv'}>Source data (CSV)</Link>
      <Link to={project.url}>Reproduce the benchmark</Link></div>
  </section>;
}

function ProjectImage({ visual, eager = false }) {
  const { prefix } = useContext(Page);
  const href = prefix + visual.image;
  return <figure>
    <a href={href} aria-label={'Open full-size figure, ' + visual.caption}>
      <img src={href} alt={visual.alt} loading={eager ? 'eager' : 'lazy'} />
    </a>
    <figcaption>{visual.caption}</figcaption>
  </figure>;
}

function Project({ project, next }) {
  const shift = project.id === 'shiftguard';
  const visuals = [{ image: project.image, alt: project.image_alt, caption: project.caption }, ...(project.gallery || [])];
  const show = shift ? visuals : visuals.slice(1);
  return <article className="wrap project-page" data-page={'project-' + project.id}>
    <a className="back-link" href="../../work/"><Arrow back /> All projects</a>
    <header className="page-heading">
      <p className="eyebrow">{project.category}</p>
      <h1 id="project-page-title">{project.name}</h1>
      <p className="lead">{project.question}</p>
      <p>{project.description}</p>
      <div className="links">
        {project.url && <Link to={project.url}>View repository</Link>}
        {shift && <a className="text-link" href="#comparison">Compare datasets ↓</a>}
      </div>
    </header>
    {shift ? <Comparison project={project}/> :
      <div className="project-lead"><ProjectImage visual={visuals[0]} eager /></div>}
    <div className="project-page-content">
      <section>
        <h2>{shift ? 'How I tested it' : 'Approach'}</h2>
        {project.details.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
        {shift && <>
          <h3>Detection and early warning</h3>
          <p>Only 427 of 3,200 metric sequences raised an alert by the time of failure without an earlier false alarm. Ranking a failing window correctly is a different task from warning someone in time to act.</p>
        </>}
      </section>
      <aside>
        <h2 className="eyebrow">{shift ? 'Experiment design' : 'Key details'}</h2>
        <ul>{project.highlights.map(item => <li key={item}>{item}</li>)}</ul>
        <h2 className="eyebrow">Tools</h2><p>{project.stack.join(' · ')}</p>
        {project.result && <p className="result">{project.result}</p>}
      </aside>
    </div>
    {show.length > 0 && <section className="gallery">
      <h2>{project.group === 'Software' ? 'Screenshots' : 'Figures'}</h2>
      <div className="detail-gallery">
        {show.map(v => <ProjectImage key={v.image} visual={v} />)}
      </div>
    </section>}
    <nav className="project-next" aria-label="Project navigation">
      <a href="../../work/"><Arrow back /> All projects</a>
      <Link to={'projects/' + next.id + '/'}>{next.name}</Link>
    </nav>
  </article>;
}

const pages = { top: Home, work: Work, research: Research, about: About, now: Now };

export function renderViews(data, study) {
  const result = {};
  function view(page, prefix, children) {
    result[page] = renderToStaticMarkup(
      <Page.Provider value={{ ...data, page, prefix }}>
        <a href="#main" className="skip-link">Skip to content</a>
        <Header />
        <main id="main" tabIndex={-1}>{children}</main>
        <Footer />
      </Page.Provider>
    );
  }
  for (const [id, Component] of Object.entries(pages)) {
    view(id, id === 'top' ? '' : '../', <Component />);
  }
  data.projects.forEach((project, i) => {
    const id = 'project-' + project.id;
    const next = data.projects[(i + 1) % data.projects.length];
    // This input is the local, escaped WMSV HTML template, never visitor-supplied HTML.
    view(id, '../../', project.id === 'wmsv'
      ? <div data-page={id} dangerouslySetInnerHTML={{__html: study}} />
      : <Project project={project} next={next} />);
  });
  return result;
}
