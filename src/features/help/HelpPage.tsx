import * as stylex from '@stylexjs/stylex';
import { styles } from '@/styles/shared';
import { helpStyles } from '@/styles/help';
import { HELP_SECTIONS } from './helpContent';
import { ArrowLeft } from 'lucide-react';
import { Alert, BackLink, HeaderPage, LinkButton } from '@/components';

export function HelpPage() {
  return (
    <main {...stylex.props(styles.page)}>
      <HeaderPage
        title="Bantuan"
        description="Panduan singkat membuat undangan cetak, mencetak label tamu presisi, dan menerbitkan undangan digital."
        back={
          <BackLink to="/" aria-label="Kembali ke daftar proyek">
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Daftar Proyek</span>
          </BackLink>
        }
      />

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
          {section.note ? <Alert variant="warning">{section.note}</Alert> : null}
        </section>
      ))}

      <p {...stylex.props(helpStyles.backRow)}>
        <LinkButton to="/" >
          Kembali ke Daftar Proyek
        </LinkButton>
      </p>
    </main>
  );
}
