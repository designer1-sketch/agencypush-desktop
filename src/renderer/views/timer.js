window.AgencyPushViews = window.AgencyPushViews || {};

window.AgencyPushViews.timer = function timerView(root, props) {
  root.innerHTML = '';

  const wrap = document.createElement('section');
  wrap.className = 'view view-timer';

  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'btn-text back';
  back.textContent = '← Tasks';
  back.addEventListener('click', () => {
    props.onBack();
  });

  const projectName = document.createElement('p');
  projectName.className = 'project-label';
  projectName.textContent = props.project.name;

  const taskName = document.createElement('h1');
  taskName.textContent = props.task.name;

  const elapsed = document.createElement('p');
  elapsed.className = 'elapsed';
  elapsed.textContent = window.AgencyPushFormat.formatDuration(0);

  function hoursBlock(headingText, todayKey, weekKey) {
    const section = document.createElement('section');
    section.className = 'hours-block';
    const heading = document.createElement('h2');
    heading.textContent = headingText;
    const list = document.createElement('dl');
    list.className = 'totals';
    list.innerHTML =
      '<div><dt>Today</dt><dd data-hours="' + todayKey + '">0:00:00</dd></div>' +
      '<div><dt>This week</dt><dd data-hours="' + weekKey + '">0:00:00</dd></div>';
    section.append(heading, list);
    return section;
  }

  const taskHours = hoursBlock('Time on this task', 'task-today', 'task-week');
  const personalHours = hoursBlock('Your working hours (all tasks)', 'personal-today', 'personal-week');

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'btn-primary btn-timer';
  toggle.textContent = 'Start timer';

  const status = document.createElement('p');
  status.className = 'status timer-status';
  status.hidden = true;

  wrap.append(back, projectName, taskName, elapsed, taskHours, toggle, status, personalHours);
  root.appendChild(wrap);

  let taskRow = null;
  let savedClear = null;

  function formatDuration(totalSeconds) {
    return window.AgencyPushFormat.formatDuration(totalSeconds);
  }

  function runningOverlaySeconds() {
    const running = props.getTimer();
    if (!running || running.taskId !== props.task.id) {
      return 0;
    }
    return Math.max(0, (Date.now() - running.startedAtMs) / 1000);
  }

  function paintSelectedTask() {
    const painted = window.AgencyPushFormat.formatTaskHoursBlock(taskRow, runningOverlaySeconds());
    const today = taskHours.querySelector('[data-hours="task-today"]');
    const week = taskHours.querySelector('[data-hours="task-week"]');
    if (today) {
      today.textContent = painted.today;
    }
    if (week) {
      week.textContent = painted.week;
    }
  }

  function paintPersonalHours(totals) {
    const painted = window.AgencyPushFormat.formatPersonalHours(totals);
    const today = personalHours.querySelector('[data-hours="personal-today"]');
    const week = personalHours.querySelector('[data-hours="personal-week"]');
    if (today) {
      today.textContent = painted.today;
    }
    if (week) {
      week.textContent = painted.week;
    }
  }

  function setStatus(message, isError) {
    if (savedClear) {
      clearTimeout(savedClear);
      savedClear = null;
    }
    if (!message) {
      status.hidden = true;
      status.textContent = '';
      status.classList.remove('error');
      return;
    }
    status.hidden = false;
    status.textContent = message;
    status.classList.toggle('error', Boolean(isError));
    if (!isError && message === 'Saved.') {
      savedClear = setTimeout(() => {
        savedClear = null;
        setStatus('', false);
      }, 3000);
    }
  }

  async function refreshTotals() {
    try {
      const result = await props.loadTotals();
      taskRow = result.byTask && result.byTask[props.task.id] ? result.byTask[props.task.id] : null;
      paintSelectedTask();
      paintPersonalHours(result);
    } catch (err) {
      console.error('Failed to load time totals', { err });
    }
  }

  function paintElapsed() {
    const running = props.getTimer();
    if (!running || running.taskId !== props.task.id) {
      elapsed.textContent = formatDuration(0);
      toggle.textContent = 'Start timer';
      toggle.classList.remove('is-running');
      paintSelectedTask();
      return;
    }
    const seconds = (Date.now() - running.startedAtMs) / 1000;
    elapsed.textContent = formatDuration(seconds);
    toggle.textContent = 'Stop timer';
    toggle.classList.add('is-running');
    paintSelectedTask();
  }

  let tick = setInterval(paintElapsed, 250);
  paintElapsed();
  refreshTotals();

  toggle.addEventListener('click', async () => {
    const running = props.getTimer();
    toggle.disabled = true;
    try {
      if (running && running.taskId === props.task.id) {
        setStatus('Saving…', false);
        await props.onStop();
        setStatus('Saved.', false);
        await refreshTotals();
      } else {
        setStatus('', false);
        await props.onStart(props.task);
      }
      paintElapsed();
    } catch (err) {
      console.error('Timer start/stop failed', { err });
      setStatus(err && err.message ? err.message : 'Could not update timer', true);
    } finally {
      toggle.disabled = false;
    }
  });

  return function cleanup() {
    clearInterval(tick);
    tick = null;
    if (savedClear) {
      clearTimeout(savedClear);
      savedClear = null;
    }
  };
};
