import recruitment.RecorderBridge

def runner = new RecorderBridge('RECRUIT_VAC_Create_10')
try {
    runner.step('setTimeout', '30000', '')
    runner.step('echo', 'START RECRUIT_VAC_Create_10 (original TC_RECRUIT_VAC_010)', '')
    runner.step('open', '/web/index.php/recruitment/viewJobVacancy', '')
    runner.step('waitForElementPresent', 'xpath=//button[normalize-space()=\'Add\']', '')
    runner.step('echo', 'SCREENSHOT_CHECKPOINT RECRUIT_VAC_Create_10_01_BEFORE_CREATE_ADD.png', '')
    runner.step('captureEntirePageScreenshot', 'RECRUIT_VAC_Create_10_01_BEFORE_CREATE_ADD.png', '')
    runner.step('click', 'xpath=//button[normalize-space()=\'Add\']', '')
    runner.step('waitForElementPresent', 'xpath=//h6[normalize-space()=\'Add Vacancy\']', '')
    runner.step('storeEval', '\'G01_23130299_\'+new Date().getTime()+\'_V10\'', 'vacancyName')
    runner.step('echo', 'FIXTURE ${vacancyName} / RECRUIT_VAC_Create_10', '')
    runner.step('click', 'xpath=//label[normalize-space()=\'Job Title\']/ancestor::div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-input-group \')][1]//div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-select-text-input \')]', '')
    runner.step('waitForElementPresent', 'xpath=//div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-select-option \')][.//span[normalize-space()="QA Engineer"]]', '')
    runner.step('click', 'xpath=//div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-select-option \')][.//span[normalize-space()="QA Engineer"]]', '')
    runner.step('assertText', 'xpath=//label[normalize-space()=\'Job Title\']/ancestor::div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-input-group \')][1]//div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-select-text-input \')]', 'QA Engineer')
    runner.step('type', 'xpath=//label[normalize-space()=\'Vacancy Name\']/ancestor::div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-input-group \')][1]//input', '${vacancyName}')
    runner.step('type', 'xpath=//label[normalize-space()=\'Description\']/ancestor::div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-input-group \')][1]//textarea', 'Invalid positions input')
    runner.vars['managerName'] = new recruitment.VacancyChecks(runner).chooseConfiguredManager()
    String positions = recruitment.VacancyChecks.input('Number of Positions')
    runner.step('assertValue', positions, '')
    runner.step('type', positions, '-1')
    String actualPosition = runner.driver().findElement(org.openqa.selenium.By.xpath(runner.xp(positions))).getDomProperty('value')
    assert actualPosition != null : 'Positions DOM value must be available after typing'
    if (actualPosition == '') {
        recruitment.EvidenceCapture.capture('VALIDATION_INPUT_BLOCKED', false, [field:'Number of Positions', attempted:'-1', actual:''])
    } else {
        runner.step('assertValue', positions, '-1')
        runner.step('click', 'xpath=//form[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-form \')]//button[@type=\'submit\' and normalize-space()=\'Save\']', '')
        new recruitment.VacancyChecks(runner).validation('Number of Positions', '(?i).*(?:numeric|number|digits|invalid|range|between).*')
    }
    runner.finished()
} catch (Throwable t) {
    runner.failed(t)
    throw t
}
