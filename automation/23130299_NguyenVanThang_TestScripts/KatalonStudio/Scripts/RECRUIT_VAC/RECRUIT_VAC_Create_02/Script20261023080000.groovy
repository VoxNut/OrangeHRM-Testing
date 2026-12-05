import recruitment.EvidenceCapture
import recruitment.RecorderBridge
import recruitment.VacancyChecks
import recruitment.CandidateChecks
import recruitment.EmployeeIdentity

def runner = new RecorderBridge('RECRUIT_VAC_Create_02')
try {
    runner.step('setTimeout', '30000', '')
    runner.step('echo', 'START RECRUIT_VAC_Create_02 (original TC_RECRUIT_VAC_002)', '')
    runner.step('open', '/web/index.php/recruitment/viewJobVacancy', '')
    runner.step('waitForElementPresent', 'xpath=//button[normalize-space()=\'Add\']', '')
    runner.step('echo', 'SCREENSHOT_CHECKPOINT RECRUIT_VAC_Create_02_01_BEFORE_CREATE_ADD.png', '')
    runner.step('captureEntirePageScreenshot', 'RECRUIT_VAC_Create_02_01_BEFORE_CREATE_ADD.png', '')
    runner.step('click', 'xpath=//button[normalize-space()=\'Add\']', '')
    runner.step('waitForElementPresent', 'xpath=//h6[normalize-space()=\'Add Vacancy\']', '')
    runner.step('storeEval', '\'G01_23130299_\'+new Date().getTime()+\'_V02\'', 'vacancyName')
    runner.step('echo', 'FIXTURE ${vacancyName} / RECRUIT_VAC_Create_02', '')
    runner.step('click', 'xpath=//label[normalize-space()=\'Job Title\']/ancestor::div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-input-group \')][1]//div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-select-text-input \')]', '')
    runner.step('waitForElementPresent', 'xpath=//div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-select-option \')][.//span[normalize-space()="QA Engineer"]]', '')
    runner.step('click', 'xpath=//div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-select-option \')][.//span[normalize-space()="QA Engineer"]]', '')
    runner.step('assertText', 'xpath=//label[normalize-space()=\'Job Title\']/ancestor::div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-input-group \')][1]//div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-select-text-input \')]', 'QA Engineer')
    runner.step('storeText', VacancyChecks.select('Job Title'), 'selectedJobTitle')
    runner.step('type', 'xpath=//label[normalize-space()=\'Vacancy Name\']/ancestor::div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-input-group \')][1]//input', '${vacancyName}')
    runner.step('type', 'xpath=//label[normalize-space()=\'Description\']/ancestor::div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-input-group \')][1]//textarea', 'QA automation')
    runner.vars['managerName'] = new recruitment.VacancyChecks(runner).chooseConfiguredManager()
    Map selectedManagerProof = new LinkedHashMap(runner.executionContext.managerDiscovery.lastSelection)
    assert selectedManagerProof.employeeId?.toString() ==~ /[1-9]\d*/ : 'Selected manager needs verified numeric identity'
    VacancyChecks.assertManagerName(runner.vars['managerName'], selectedManagerProof.displayName.toString())
    runner.step('type', 'xpath=//label[normalize-space()=\'Number of Positions\']/ancestor::div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-input-group \')][1]//input', '3')
    runner.step('ensureChecked', 'xpath=//div[contains(concat(\' \',normalize-space(@class),\' \'),\' orangerhrm-switch-wrapper \')][.//*[normalize-space()=\'Active\']]//input[@type=\'checkbox\']', '')
    runner.step('ensureChecked', 'xpath=//div[contains(concat(\' \',normalize-space(@class),\' \'),\' orangerhrm-switch-wrapper \')][.//*[contains(normalize-space(),\'Publish in RSS Feed\')]]//input[@type=\'checkbox\']', '')
    runner.step('echo', 'SCREENSHOT_CHECKPOINT RECRUIT_VAC_Create_02_02_BEFORE_SETUP_CREATE_SAVE.png', '')
    runner.step('captureEntirePageScreenshot', 'RECRUIT_VAC_Create_02_02_BEFORE_SETUP_CREATE_SAVE.png', '')
    runner.step('click', 'xpath=//form[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-form \')]//button[@type=\'submit\' and normalize-space()=\'Save\']', '')
    runner.step('waitForElementPresent', 'xpath=//h6[normalize-space()=\'Edit Vacancy\']', '')
    runner.step('waitForValue', 'xpath=//label[normalize-space()=\'Vacancy Name\']/ancestor::div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-input-group \')][1]//input', '${vacancyName}')
    runner.step('assertValue', 'xpath=//label[normalize-space()=\'Vacancy Name\']/ancestor::div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-input-group \')][1]//input', '${vacancyName}')
    runner.step('storeLocation', 'savedVacancyUrl', '')
    assert CandidateChecks.vacancyRecordUrl(runner.vars['savedVacancyUrl']) : 'Save did not identify a numeric Vacancy URL'
    String ownedVacancyUrl = runner.vars['savedVacancyUrl']
    String ownedVacancyId = new URI(ownedVacancyUrl).path.tokenize('/')[-1]
    runner.step('assertText', 'xpath=//label[normalize-space()=\'Job Title\']/ancestor::div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-input-group \')][1]//div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-select-text-input \')]', 'QA Engineer')
    runner.step('waitForValue', 'xpath=//label[normalize-space()=\'Hiring Manager\']/ancestor::div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-input-group \')][1]//input[@placeholder=\'Type for hints...\']', '${managerName}')
    runner.step('assertValue', 'xpath=//label[normalize-space()=\'Number of Positions\']/ancestor::div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-input-group \')][1]//input', '3')
    runner.step('echo', 'SETUP CREATED: ${vacancyName} at ${savedVacancyUrl}; CLEANUP ONLY OWN RECORD AFTER EVIDENCE', '')
    runner.step('open', '${savedVacancyUrl}', '')
    runner.step('waitForElementPresent', 'xpath=//h6[normalize-space()=\'Edit Vacancy\']', '')
    runner.step('waitForValue', 'xpath=//label[normalize-space()=\'Vacancy Name\']/ancestor::div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-input-group \')][1]//input', '${vacancyName}')
    runner.step('assertValue', 'xpath=//label[normalize-space()=\'Vacancy Name\']/ancestor::div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-input-group \')][1]//input', '${vacancyName}')
    // Fresh GET of the numeric ID created above; form/toast alone is not persistence proof.
    assert runner.driver().currentUrl == ownedVacancyUrl : 'Reopen switched Vacancy identity'
    assert new URI(runner.driver().currentUrl).path.tokenize('/')[-1] == ownedVacancyId
    runner.step('waitForText', VacancyChecks.select('Job Title'), runner.vars['selectedJobTitle'])
    runner.step('assertText', VacancyChecks.select('Job Title'), runner.vars['selectedJobTitle'])
    String persistedManager = new VacancyChecks(runner).assertManagerValue(runner.vars['managerName'])
    // Resolve the persisted display label back to the originally selected active empNumber.
    // The UI does not expose the stored Vacancy manager FK directly; retain that evidence limit.
    Map persistedManagerIdentity = EmployeeIdentity.resolve(runner.driver(), '/api/v2/pim/employees',
        selectedManagerProof.query.toString(), persistedManager, selectedManagerProof.employeeId.toString())
    assert persistedManagerIdentity.id.toString() == selectedManagerProof.employeeId.toString() : 'Manager numeric identity changed'
    runner.step('assertValue', 'xpath=//label[normalize-space()=\'Description\']/ancestor::div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-input-group \')][1]//textarea', 'QA automation')
    runner.step('assertValue', 'xpath=//label[normalize-space()=\'Number of Positions\']/ancestor::div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-input-group \')][1]//input', '3')
    runner.step('assertChecked', 'xpath=//div[contains(concat(\' \',normalize-space(@class),\' \'),\' orangerhrm-switch-wrapper \')][.//*[normalize-space()=\'Active\']]//input[@type=\'checkbox\']', '')
    runner.step('assertChecked', 'xpath=//div[contains(concat(\' \',normalize-space(@class),\' \'),\' orangerhrm-switch-wrapper \')][.//*[contains(normalize-space(),\'Publish in RSS Feed\')]]//input[@type=\'checkbox\']', '')
    runner.step('echo', 'ASSERTIONS COMPLETED: RECRUIT_VAC_Create_02; inspect screenshot tab and keep own fixture ledger.', '')
    EvidenceCapture.capture('AFTER_REOPEN', false, [vacancyId:ownedVacancyId,
        managerLabelEmployeeId:persistedManagerIdentity.id, jobTitle:runner.vars['selectedJobTitle']])
    runner.finished()
} catch (Throwable t) {
    runner.failed(t)
    throw t
}
