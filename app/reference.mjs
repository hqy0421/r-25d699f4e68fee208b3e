const back = document.querySelector('#return-reader');
if (back) {
  back.addEventListener('click', () => {
    if (document.referrer && new URL(document.referrer).origin === location.origin) {
      history.back();
      return;
    }
    location.assign('/');
  });
}

