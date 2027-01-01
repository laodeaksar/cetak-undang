import { Link } from '@tanstack/react-router';
import * as stylex from '@stylexjs/stylex';
import { styles } from '@/styles/shared';
import { helpStyles } from '@/styles/help';
import { HELP_SECTIONS } from './helpContent';

export function HelpPage() {
  return (
    <main {...stylex.props(styles.page)}>
      <header {...stylex.props(styles.appHeader)}>
        <h1 {...stylex.props(styles.appTitle)}>Bantuan CetakUndang</h1>
      </header>
      <p {...stylex.props(helpStyles.intro)}>
        Panduan singkat membuat undangan cetak, mencetak label nama tamu yang
        presisi, dan menerbitkan undangan digital. Semua bisa dikerjakan
        tanpa login, kecuali langkah menerbitkan undangan digital.
      </p>

      {HELP_SECTIONS.map((section) => (
        <section
          key={section.id}
          aria-labelledby={`bantuan-${section.id}`}
          {...stylex.props(helpStyles.section)}
        >
          <h2 id={`bantuan-${section.id}`} {...stylex.props(helpStyles.sectionTitle)}>
            {section.title}
          </h2>
          <ol {...stylex.props(helpStyles.steps)}>
            {section.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {section.note ? <p {...stylex.props(helpStyles.note)}>{section.note}</p> : null}
        </section>
      ))}

      <p {...stylex.props(helpStyles.backRow)}>
        <Link to="/" {...stylex.props(styles.button)}>
          Kembali ke Daftar Proyek
        </Link>
      </p>
    </main>
  );
}
