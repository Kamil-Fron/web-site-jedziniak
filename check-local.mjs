import {spawnSync} from 'node:child_process'
import {mkdtempSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {dirname,join} from 'node:path'
const env={...process.env,VIKI_LOCAL_DATA_DIR:mkdtempSync('.qa-regression-'),VIKI_TEST_URL:'',VIKI_TEST_ADMIN_PASSWORD:randomUUID(),VIKI_SHOW_LOCAL_PASSWORD:'0',VIKI_PORT:'0'}
delete env.VIKI_TEST_PREVIEW_PASSWORD
env.NODE_PATH=env.NODE_PATH||join(dirname(dirname(process.execPath)),'node_modules')
for(const args of [
 ['--test','studio.test.mjs'],
 ['stage-smoke.mjs'],
 ['settings-smoke.mjs'],
 ['facebook-publish-smoke.mjs'],
 ['facebook-one-test-smoke.mjs'],
 ['qa-ux-forms.mjs'],
 ['qa-hero.mjs'],
 ['qa-hero.mjs','--qa-release'],
 ['check-release.mjs'],
 ['qa-v2-navigation.mjs'],
 ['qa-v2-zaplanuj.mjs'],
 ['qa-v2-contact-saved.mjs'],
 ['qa-v2-inquiry-delete.mjs'],
 ['qa-photo-pins.mjs'],
 ['qa-v2-inspirations.mjs'],
 ['qa-v2-public-portfolio.mjs'],
 ['qa-v2-gallery-paths.mjs'],
 ['qa-v2-project-trash.mjs'],
 ['qa-v2-project-visibility.mjs'],
 ['qa-v2-gallery-purge.mjs'],
 ['qa-v2-gallery-facebook.mjs'],
 ['qa-v2-avif-drop.mjs'],
 ['qa-v2-offer.mjs'],
 ['qa-v2-desktop-layout.mjs'],
 ['qa-v2-reviews-display.mjs'],
 ['qa-v2-album.mjs'],
 ['qa-v2-inquiry-inspirations.mjs'],
 ['qa-v2-demo-visibility.mjs'],
 ['qa-v2-admin-micro.mjs'],
 ['qa-v2-admin-attachment-preview.mjs'],
 ['qa-v2-case-contact.mjs'],
 ['qa-v2-closed-cases.mjs'],
 ['qa-v2-closure-reason.mjs'],
 ['qa-v2-mail-reply.mjs'],
 ['qa-v2-dashboard-day.mjs'],
 ['qa-v2-admin-agenda.mjs'],
 ['qa-v2-calendar-workflow.mjs'],
 ['qa-v2-settings-ux.mjs'],
 ['qa-v2-panel-nav.mjs'],
 ['qa-panel-access.mjs'],
 ['qa-panel-reports.mjs'],
 ['qa-local.mjs']
]){
 // The end-to-end suite also runs qa-flow, multi-size screenshots, CRM and exports.
 const timeout=args[0]==='qa-local.mjs'?420000:240000
 const result=spawnSync(process.execPath,args,{env,stdio:'inherit',timeout})
 if(result.error||result.signal)console.error(args.join(' '),result.error?.code||result.signal,'limit',timeout,'ms')
 if(result.status!==0)process.exit(result.status||1)
}
