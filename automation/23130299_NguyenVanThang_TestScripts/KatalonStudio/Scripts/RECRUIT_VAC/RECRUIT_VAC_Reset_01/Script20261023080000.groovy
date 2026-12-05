import recruitment.RecorderBridge
import recruitment.VacancyChecks
import recruitment.CandidateChecks
import recruitment.CandidateReadback

def runner = new RecorderBridge('RECRUIT_VAC_Reset_01')
def checks = new VacancyChecks(runner)

try {
    runner.step('setTimeout', '30000', '')
    // Exactly two case-owned creates; no borrowed control and no PIM provisioning here.

    Map fixtureA = checks.createFilterFixture('V21A', 'ASM10 Reset fixture A / ' + runner.namespaceToken)
    Map fixtureB = checks.createFilterFixture('V21B', 'ASM10 Reset fixture B / ' + runner.namespaceToken)
    assert fixtureA.id != fixtureB.id && fixtureA.name != fixtureB.name : 'Two distinct owned Vacancy fixtures required'
    // Existing same-origin, GET-only summary reader binds each unique result label to its created ID.
    // It does not refresh/search/reset the UI or replace a missing owned record.
    def verifyOwnedResultIdentities = {
        Map snapshot = new CandidateReadback(runner.executionContext).vacancyOptions(false)
        [fixtureA, fixtureB].each { Map fixture ->
            List matches = snapshot.data.findAll {
                it.id.toString() == fixture.id || it.name == fixture.name
            }
            assert matches.size() == 1 : 'Owned ID/name is missing, duplicated or replaced; stop on shared-data drift'
            assert matches[0].id.toString() == fixture.id && matches[0].name == fixture.name :
                'Exact owned Vacancy ID/name association changed'
            assert matches[0].status == true : 'Owned Reset fixture is no longer active'
        }
    }

    runner.vars['vacancyName'] = fixtureA.name
    runner.vars['savedVacancyUrl'] = fixtureA.url
    runner.vars['managerName'] = fixtureA.manager
    runner.step('open', '/web/index.php/recruitment/viewJobVacancy', '')
    checks.ready()
    checks.assertResetDefaults()
    verifyOwnedResultIdentities()
    checks.resolveFixtureManager()
    checks.chooseFilter('Job Title', 'QA Engineer')
    checks.chooseFilter('Vacancy', fixtureA.name.toString())
    checks.filterFixtureManager()
    checks.chooseFilter('Status', 'Active')
    checks.tableAction('Search')
    Map filtered = checks.tableState()
    assert filtered.ready == true && filtered.rows == 1 :
        'Pre-Reset filter must narrow to the single selected owned Vacancy'
    checks.assertResults(['Job Title':'QA Engineer', 'Vacancy':fixtureA.name.toString(),
        'Hiring Manager':runner.vars['selectedManagerFilter'], 'Status':'Active'], [fixtureA.name.toString()])
    runner.journal([kind:'asm10-reset-result', phase:'filtered', state:'verified',
        selectedId:fixtureA.id, excludedControlId:fixtureB.id, observedTable:filtered])
    runner.step('captureEntirePageScreenshot', 'AFTER_FILTERED_A_ONLY.png', '')

    // One native Reset under test. No corrective Search/Reset or list reopen afterwards.
    checks.tableAction('Reset')
    checks.assertResetDefaults()
    Map nativeResetResult = checks.tableState()
    assert nativeResetResult.ready == true : 'Native Reset must settle the default-filter result'
    runner.step('captureEntirePageScreenshot', 'AFTER_RESET_DEFAULTS.png', '')
    verifyOwnedResultIdentities()
    // Only now may assertResults use native Next to inspect the complete Reset result.
    checks.assertResults([:], [fixtureA.name.toString(), fixtureB.name.toString()])
    runner.journal([kind:'asm10-reset-result', phase:'after-native-reset', state:'verified',
        filterDefaultsVerified:true, firstPage:nativeResetResult,
        ownedFixtures:[fixtureA,fixtureB].collect { [id:it.id,name:it.name] }])
    runner.finished()
} catch (Throwable failure) {
    runner.failed(failure)
    throw failure
}
