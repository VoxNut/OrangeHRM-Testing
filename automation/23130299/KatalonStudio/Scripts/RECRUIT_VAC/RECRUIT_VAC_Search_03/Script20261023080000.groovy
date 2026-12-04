import recruitment.EvidenceCapture
import recruitment.RecorderBridge
import recruitment.VacancyChecks

def runner = new RecorderBridge('RECRUIT_VAC_Search_03')
def checks = new VacancyChecks(runner)
try {
    runner.step('setTimeout', '30000', '')
    runner.step('echo', 'START RECRUIT_VAC_Search_03 (original TC_RECRUIT_VAC_018)', '')
    Map target = checks.createFilterFixture('V19A', 'ASM10 Search target / ' + runner.namespaceToken)
    Map control = checks.createFilterFixture('V19B', 'ASM10 Search control / ' + runner.namespaceToken)
    assert target.id != control.id && target.name != control.name : 'Search requires two independent owned records'
    runner.step('open', '/web/index.php/recruitment/viewJobVacancy', '')
    checks.chooseFilter('Vacancy', target.name.toString())
    checks.tableAction('Search')
    checks.assertResults(['Vacancy':target.name.toString()], [target.name.toString()])
    EvidenceCapture.capture('RESULT_SET_VERIFIED', false, [includedVacancyId:target.id, excludedVacancyId:control.id])
    runner.finished()
} catch (Throwable t) {
    runner.failed(t)
    throw t
}
