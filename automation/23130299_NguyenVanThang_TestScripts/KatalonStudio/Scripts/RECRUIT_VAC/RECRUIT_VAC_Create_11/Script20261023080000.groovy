import recruitment.RecorderBridge
import recruitment.VacancyChecks
import recruitment.EvidenceCapture
import org.openqa.selenium.By

def runner = new RecorderBridge('RECRUIT_VAC_Create_11')
try {
    runner.step('setTimeout', '30000', '')
    runner.step('echo', 'START RECRUIT_VAC_Create_11 (original TC_RECRUIT_VAC_011)', '')
    runner.step('open', '/web/index.php/recruitment/viewJobVacancy', '')
    runner.step('waitForElementPresent', 'xpath=//button[normalize-space()=\'Add\']', '')
    runner.step('echo', 'SCREENSHOT_CHECKPOINT RECRUIT_VAC_Create_11_01_BEFORE_CREATE_ADD.png', '')
    runner.step('captureEntirePageScreenshot', 'RECRUIT_VAC_Create_11_01_BEFORE_CREATE_ADD.png', '')
    runner.step('click', 'xpath=//button[normalize-space()=\'Add\']', '')
    runner.step('waitForElementPresent', 'xpath=//h6[normalize-space()=\'Add Vacancy\']', '')
    runner.step('storeEval', '\'G01_23130299_\'+new Date().getTime()+\'_V11\'', 'vacancyName')
    runner.step('echo', 'FIXTURE ${vacancyName} / RECRUIT_VAC_Create_11', '')
    runner.step('click', 'xpath=//label[normalize-space()=\'Job Title\']/ancestor::div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-input-group \')][1]//div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-select-text-input \')]', '')
    runner.step('waitForElementPresent', 'xpath=//div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-select-option \')][.//span[normalize-space()="QA Engineer"]]', '')
    runner.step('click', 'xpath=//div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-select-option \')][.//span[normalize-space()="QA Engineer"]]', '')
    runner.step('assertText', 'xpath=//label[normalize-space()=\'Job Title\']/ancestor::div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-input-group \')][1]//div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-select-text-input \')]', 'QA Engineer')
    runner.step('type', 'xpath=//label[normalize-space()=\'Vacancy Name\']/ancestor::div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-input-group \')][1]//input', '${vacancyName}')
    runner.step('type', 'xpath=//label[normalize-space()=\'Description\']/ancestor::div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-input-group \')][1]//textarea', 'Text entered into Number of Positions')
    runner.vars['managerName'] = new recruitment.VacancyChecks(runner).chooseConfiguredManager()
    def positionInput = {
        runner.driver().findElement(By.xpath(VacancyChecks.group('Number of Positions') + '//input'))
    }
    String baseline = positionInput().getDomProperty('value')
    assert baseline == '' : 'Input-blocking branch requires a verified empty Add-form baseline'
    runner.step('type', 'xpath=//label[normalize-space()=\'Number of Positions\']/ancestor::div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-input-group \')][1]//input', 'abc')
    String enteredPosition = positionInput().getDomProperty('value')
    assert enteredPosition != null : 'Could not read Positions after typing'
    runner.journal([kind:'asm10-positions-input', baseline:baseline, attempted:'abc', actual:enteredPosition])
    if (enteredPosition == 'abc') {
        runner.step('echo', 'SCREENSHOT_CHECKPOINT RECRUIT_VAC_Create_11_02_BEFORE_INVALID_SAVE.png', '')
        runner.step('captureEntirePageScreenshot', 'RECRUIT_VAC_Create_11_02_BEFORE_INVALID_SAVE.png', '')
        runner.step('click', 'xpath=//form[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-form \')]//button[@type=\'submit\' and normalize-space()=\'Save\']', '')
        runner.step('waitForElementPresent', 'xpath=//h6[normalize-space()=\'Add Vacancy\']', '')
        runner.step('assertValue', VacancyChecks.input('Number of Positions'), 'abc')
        new VacancyChecks(runner).validation('Number of Positions', '(?i).*(?:numeric|number|digits|invalid|range|between).*')
        runner.journal([kind:'asm10-positions-observation', mode:'validation-rejected', input:'abc', afterTyping:enteredPosition, submitted:true])
    } else if (enteredPosition == baseline) {
        assert enteredPosition == '' : 'All alphabetic characters must be blocked, not partially retained'
        runner.journal([kind:'asm10-positions-observation', mode:'input-blocked', input:'abc', afterTyping:enteredPosition, submitted:false])
        EvidenceCapture.capture('VALIDATION_INPUT_BLOCKED', false, [field:'Number of Positions', attempted:'abc', actual:enteredPosition])
        runner.step('echo', 'All letters blocked before Save; do not submit an optional blank Positions field.', '')
    } else {
        runner.journal([kind:'asm10-positions-observation', mode:'conversion-unclarified', input:'abc', afterTyping:enteredPosition, submitted:false])
        assert !(enteredPosition ==~ /.*[A-Za-z].*/) : 'Partial alphabetic input (for example a or ab) must never pass'
        throw new IllegalStateException('[NEEDS_CLARIFICATION / POSITIONS_CONVERSION] Input differs from abc and the empty baseline. No oracle permits trimming, conversion or defaults; no Save sent.')
    }
    runner.step('echo', 'ASSERTIONS COMPLETED: RECRUIT_VAC_Create_11; inspect screenshot tab and keep own fixture ledger.', '')
    runner.finished()
} catch (Throwable t) {
    runner.failed(t)
    throw t
}
