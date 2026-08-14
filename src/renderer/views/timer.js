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

  const selected = document.createElement('p');
  selected.className = 'task-selected-totals';
  selected.textContent = 'Today on this task: 0:00:00 · This week: 0:00:00';

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'btn-primary btn-timer';
  toggle.textContent = 'Start timer';

  const status = document.createElement('p');
  status.className = 'status';
  status.hidden = true;

  const totals = document.createElement('dl');
  totals.className = 'totals';
  totals.innerHTML =
    '<div><dt>Today</dt><dd id="total-today">—</dd></div>' +
    '<div><dt>This week</dt><dd id="total-week">—</dd></div>';

  wrap.append(back, projectName, taskName, elapsed, selected, toggle, status, totals);
  root.appendChild(wrap);

  let taskTodaySeconds = 0;
  let taskWeekSeconds = 0;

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
    const overlaid = window.AgencyPushFormat.overlayRunningTask(
      { todaySeconds: taskTodaySeconds, weekSeconds: taskWeekSeconds },
      runningOverlaySeconds()
    );
    selected.textContent =
      'Today on this task: ' +
      formatDuration(overlaid.todaySeconds) +
      ' · This week: ' +
      formatDuration(overlaid.weekSeconds);
  }

  function setStatus(message, isError) {
    if (!message) {
      status.hidden = true;
      status.textContent = '';
      return;
    }
    status.hidden = false;
    status.textContent = message;
    status.classList.toggle('error', Boolean(isError));
  }

  async function refreshTotals() {
    try {
      const result = await props.loadTotals();
      const today = document.getElementById('total-today');
      const week = document.getElementById('total-week');
      if (today) {
        today.textContent = formatDuration(result.todaySeconds);
      }
      if (week) {
        week.textContent = formatDuration(result.weekSeconds);
      }
      const row = result.byTask && result.byTask[props.task.id];
      taskTodaySeconds = row && row.todaySeconds ? row.todaySeconds : 0;
      taskWeekSeconds = row && row.weekSeconds ? row.weekSeconds : 0;
      paintSelectedTask();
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
  };
};
