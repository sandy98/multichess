
import chessModuleCreator from "./chess.js";

let chessModule;
try {
    chessModule = await chessModuleCreator();
} catch (err) {
    const el = document.getElementById("practice-loading");
    if (el) el.textContent = `Board engine error: ${err?.message || err}`;
    throw err;
}

const chessSet = {
      size: 100,
      b: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACgAAAAoCAYAAACM/rhtAAAC0klEQVR42u2YTagSURSAn+YPlBWvxCRMLZ6JpCCuyorIihCjFkqvWkQSrjIQRdxEENKjhVG81UNBxU3YSohcBRUhuGgjamTRoujnESbRD0WvOp07XGEYHEfFmWbhgQ9R9N6PM/fce65zc7OYxcixC7mN3EEuyE3OhLxFgMUVOQle4sgRXiMauQieHyDYQVRyEVyHFFlyH5ADcnrEm5AVluAb5LBc5A4izwc8YsJNmt3/FnHkN49cnyfITqnFlEhOQIzNe2S/lIJ3x5Dr85UuB9HjFp+E0WgEh8MBWq2WT/ITYhVT7viwLBWLRSCxsLAwLJMPxNzrng6aVK/Xg8vlgmq1ygiGQiGw2WygVCr5JE+KIbiXLyupVAq40ev1QKfT8QneE0MwySfo9XohnU5Ds9lk5HK5HMTjcdBoNHyC75AN0xZcEqrUfD7PCFosFqGK/oLopy0YERKsVCqMoNvtFhJ8IUanQ3q+b8MmjkQiUCgUwGQyCQlmxKrkpQk2aC49ZLtYguuRFntCg8EAPp8PwuEwJBIJpqKj0SgEg0FwOp2gUqm4gmGxT5I9yGcycX/NDYtutwuBQKAvtyLVWexXKBQ/Y7EYZLNZZmP2eDxgtVrBbDaD3W5nsppMJqFcLjOf4W+qtMmQJDaSLI659q5K3aRCJpOBTqcDrVZrIO12GxqNBtNA4PfvSym4rFaroVQqQa1WG0q9Xge/308Ev4tZvewwIh9xDa7h6w86Md9j/UP7wF/0/TWpMkgysRXZgTweIrhGr6RbkG3I/LRFHMhp5AyySAkhJ5Bz9Kr5lyPEPW1eIZeRU7TNWmRxFjk2ybFHtoNlOuE4ldpG0hOcLs+QfeMI3pjwGLuIqJGXE/yWXAcso8gZhJoCHtKcpdGZYIzrowgeGmNAUsWP6F2FG/P04r46xngPRxEkFXcU8Y3A7hHG20zX1xGBsUixeGZ/s85CbvEPlohjwQUcDyQAAAAASUVORK5CYII=", 
      B: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACgAAAAoCAYAAACM/rhtAAAEUklEQVR42u2YWUicVxTH41L3WsdUU6piDSK4gRSElFpKtVKVWhfEVB9CtUQfal4iioIIZWjsQ4syiAwWpIpS9cEFaRGt1JInF9xw6VgXXOJSMEpNVVr15Pwv9xscZ4ZMg99kHjzw45s7c7/v/ufce84997tx49quzWa7zdQxPzFfOJq4YGYzMDCQYmJiyMnJibhd5UgCv3J1daWFhQWC5efnQ+Aa4+YoAu+5uLjQ8PAwHR4eUmpqKgQaGFdHEejC/Ojm5kYBAQEQt80kONIU+zJ6hvz8/CBwnfnIUcR9wPwREhJC/f39tLe3RwUFBRAJvpfefWX2kDlNT0+n7e1tumgtLS3k4+MDkY+ZMHsLc2Z+gJeqqqrImk1NTVFERAREbjHv21NgJ8Q1NjbSi2x3d5fi4+Mh8lAuB9WtFuKamprMxKyvr9Ps7CwdHR2ZfL+/v09xcXEQuce8o6a4TyCusrLSordycnJEcMzNzVkUL1PQr2rmuvHY2Fg6OzszGRwBMjo6SomJiUJgc3MzzczM0OnpqUm/1tZWJbo/U0PgHTy8ra3NzDvV1dXKwEY8PDzo4ODApN/5+TlFRUXh9z41BJZh0K2tLTOBQ0NDVFpaqkSs2Iu1Wi0dHx+b9S0pKUGfJ4z3VQt85OvrKxKxNcvLyxMCDQaD1T4VFRXo8zfz5lULvI/Bx8bGrA4uiwQaGRmx2ictLQ19FtWodFDzPSsqKrI6eF1dHeXm5tLKyorF35eXl8nT0xMCv1Mrkh+h7kPEvoxlZGRA3FPmbbUEejGzYWFhYoeAYU1iSnt6ekSEg46ODhocHKSlpSWjuJqaGiXCC9TeSaKZA5T2SUlJZunlMsHBwZSVlaW09fbai1OZE41GQ2VlZdTZ2Sm8iJIfEYwkPTAwQPX19ZSSkqKI+0UWGXax1+HFhoYGm9ZeaGgoBFbbtUjFyW18fNwmgcnJyRD4sz0F6ry8vERF09vbKwKkq6tLXNHG5+7ubtHu6+ujzMxMCPxHzei9aG8xf7EH/+PrsRzYWpCcyTrwX9n+2l4ehCduMiHM74jU6elpZa2RTqej2tpafMafuMf4M7cYzVULiWRymc+Zu5Ic5lMmH0dN5ry9vZ1OTk6Ipx2CnpWXl4u1FxkZCZHLzAMmQ5ZZdy+QxyS/zLaHdKCDB7BzuLu7G8HZF1d/f3+Kjo4mvV4vxBQXF0PMHKNFUbG2tiaSeHZ2NgUFBZG3t7fxXgVUR3Lq55n3/o/Ab7FnYqpWV1dpY2NDVMQKaOMNgmLIhXKgL5nXmD/Dw8NpcnLS2GdnZ8fkGWBzc1NkgoSEBOU4EGqLuEBME7I/Nnck3/n5eRPw3cTEBCEPwotSnPbS0jDgdUhhYaFI2rjH0rMWFxdF5Msi4htbBH6IATEFzs7OFqNTvr0iGcXD8qxy2TTy4L5z6R4zMPVyrN9sEYiI+5hJtIEIG573hlxfSS94FoLl3evXrNfmaPYcziuFechUn/0AAAAASUVORK5CYII=", 
      k: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACgAAAAoCAYAAACM/rhtAAAFC0lEQVR42u1YWUhtVRi+zjnhPJZppWiKZYqCiIIVqShiPiqiIPgQ6oMT4ohDzhM4pC8Ol1SUQHG65MNFxCm8KggJqTlGimOamTj9rW+xtxztnsF7D3QIf/g4Z501ffuf93n27Eme5P8leQz9DJaqRkyDQYthmoEY3Bk0VYngc4bfGM4Fgr8zrDF8oCoEuxl2GC4EgvsC4Q9VheA7DPoMLwWCnzHoMaipmi+OCATt/ovLjQSTWclYMyUQ9JQyry+cYaNMYoEMPzBsCUEA//qRIfwB+UGBHAlrv5SYd2JoYvhVOOOQ4SeGZAadNyWGtPEdLnRzc6OCggLq6emhiooK8vb2Fokget+HabW0tKi/v5/W1tbI09MTc38xfMIQw3BmYWFBycnJ1NnZSY2NjRQSEiKe8YrB7bHktEV/KisrI1EuLy/vvjc1NZGOjg4uONDX16eRkREaHR2l7Oxs2tvbIy8vL8z9gTOioqLo+PiY77u5ubk7Y2JigpycnLDuiMHrMQQbNTQ0qK+vjx80MDBAPj4+ZGpqSh4eHlyTkLGxMU7S1dWVj11cXLhWtre3qaGhgX9PS0vjc1tbWxQZGUmWlpbk6OhIubm5/PejoyNyd3fH2g0GU0XIwSyUl5fHDxAveghRs11dXXzc1tZGvb29FBERQbu7u6Snp0fBwcF8zcLCAif28IygoCA+v7y8LFqjWBGC3xobG9P5+TktLi6+lpwIkIOEhoaSoaEh7e/v833x8fGkpqbGx4eHh2Rrayv1DLgEBG7Axr8I7iU7lwUGBvJNKSkpMgmamJjQyckJrays8HFrayv3MUnTxsXFyTzDzs6Obm9vqaOjA+O/Fak+L2EmiaeSifz8fL42ICCA/P39qbm5mf9+cHBAq6urpK6uLnO/kZERXV1d0dDQEMY3DB/LI/g9AgJSWFgol6CNjQ1dX1/T4OAgNyvMGRYWxvcnJibK3Y/AkvD1Q0VatW/gsNAATCdPAwCiHVowMzPjY5BFShLHspCTk8MJCnlxUpEgeQ/ZPjMzk29MSEiQe0l4eDhfizQCLV5cXPCkLW+flZUVnZ6eclfQ1NQkobIoJM1IvqgKuMzZ2VnmRciP0Fh9fT3Pk5CYmBi5BIeHh/lapCOhXTNSlCD84MDX15cfAFODhKzL5ufnaXp6+s5k8h4KJRNSV1cn/hb72HL3NTYip0GmpqZ4xEm7ECZFOUO5Q9DY29tLXZuVlcXPxFrBx3ve5iXoLplCQ9bW1uTg4EDR0dHcpOPj41zDoiBRQ1CP5+bmqLu7mzcJyAxwG1HDMzMzZGBgAHKzQhv2xlIHkmLtPDs7I0nBGBUHkdve3k4tLS285EHjOzs799aiqojWEFzmZwZbZfSE5UiiSUlJvHyhWYiNjeVNgq6urlRTIjLFvFhZWckbBjyIoLk5ZTeufbKcHrW4pKSE+6LY1cjAnwzvKrvlf4FyBn96qDVUk6WlpXvmRE6UXIP2zc/Pj1JTUzG+ZvhI2W9tG6Wlpfzy9PT0e5dra2vz1ml2dpYnXiR5c3Pze2uQHxHdmAdZIUsoTfACfoUO5aFmHgKRKm0O0V9VVSX2hlnKJBiMfJWRkUFFRUVUXV1NtbW1/wICAVp+3VxNTQ0VFxdTeXm5mMSfK5NgKoJgcnKSNjY2aH19/Y2xubkpNgavlPrfC5oAaBGfbwOcIVSP88fUXnnyKcNXDJ8rCV8I79u6T/9YPomqyz+Q/sFvovNp2gAAAABJRU5ErkJggg==", 
      K: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACgAAAAoCAYAAACM/rhtAAAEQklEQVR42u1YbSjlaRQfb2MZuvLBtMwqRDaZ8RKJEuslUst8kCL5JDVliiU14tMO+SBSM1ZeylqNKezW1GykS8oMZry3IYbbtFFmjLdd1NDZ83t6/nLNZf5/86+9TU79ui/Pc8753eec/znnudeuXcmVfF1SyfiD4WFtxOwYDoyXDGIEM+ytieCvjL8Z+5LgGmOF4WMtBJ8w1hmHkuA7SdjXWgh+w7jBMEqCoQxnho215eJzSfC7/8O5QYbs5gV7XkiCYees35A2vtWTWDyjm/FWPgTIrz7Gj2fIP5PkSO5NPLXuz3jMeCNtbDLGGPcZjpclhrLRCIdBQUFUWVlJ7e3tVFVVRZGRkQoRPL3eCK2DgwN1dHTQ1NQUhYSEYO1fxm1GLuMfDw8PKiwspLa2Nqqvr6fU1FTFxmtGkFZy15V8qq6upqOjIzorjY2N5OjoCAfvnZ2dqbe392Rtc3OTQkNDsbYNGzk5ObS+vv6JjaGhIfL398e+D4xwLQQf2dnZmTm1JIODg4JkYGDgJ2v4YSBXWlp6oY2NjQ0KDg7GXhPDXQ05hEWEVI10dnYKInV1dSffmUwmcnJyopSUFFU25ufnlWj8rIbgQzc3N9ra2iK1kpSURC4uLrSzsyM+5+bmCtIgqlays7OhsyjT6+JaFh8fT1pkdnZWEGpubqaDgwPxvqioSJON1tZW6B2o6T7GjIwM0ip4smNjY6mpqUkQXFlZ0aTf09MDvWPG958j+FtERIRmgiBmY2NDXl5eFBUVpVkfOSzr42dHtXtI2NXVVU0OFhcXCbUQp1dTU6OZYHJyMnRH1Dwkt1DtS0pKNDk4Pj4mX19fQdBoNGrSnZmZIZQ12VlUyS8oEwsLC5ocJSYmCoLLy8ua9BISEkiOawa1BJEH75FLlrrIeZKXl0f29va0vb2tWqe2tlZpeXla291dKBYUFKh2VlxcLOqhWunr61NC+/RLLkEWuwrC2N3dLdYyMzMpOjqa0JOxPywsTAwDGA5QG8fGxujw8NBMf3R0lFxdXbH/lRzDLi31cFpeXi4KckVFBQUEBChhESfg5+cnCKanp1NWVhah0KO/GgyGk30gg6FhYGCA+vv7Cd2Kv/+L4anHTFgji6hwhtbW0NBAExMTtLu7e24IcWoo2F1dXZSfn0/u7u50amac0Htw/d3Hx4f29vYskkHvRg7GxcXR+Pj4hXnKtvYYXnqP/H8iZJgDz57a0tISeXp6nj4damlpMduDajAyMkIxMTFYP2L46X1rMynOy8rKzJxjQMDsiLkQXQgPztramtme4eFhsx8gq4Ruggv4R29vbzF17O/vWwwf6h9O05LgBBH6tLQ00bPZ3gM9CabY2trS9PQ06SHh4eHKfUY3+QllAiUCl6LJyclLY25uTkza8rKk338vCAtOEa9fAtgA5PXToBfBO4xkxg86IUHet52u/rG8EmuX/wAA3De94co77gAAAABJRU5ErkJggg==", 
      n: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACgAAAAoCAYAAACM/rhtAAADJ0lEQVR42u2YXUiTURiA3Z+usbYYy2V/ktBsm1MINi8aGBEhkml3IrsdiHQ3RIggyBoIXnUTK1YQCF3MpGgSBGI0BkU2qDGSIsOEmSv6WTX6sbf3fJwTHx/T3PlOYxc78KDnZZzv2Xfec96X1dXVRm1wD201y11DTlarXBABJFGNcp1IgQr+RA5UU76NIt+oHONqNcgdRB4oxOTcpp+p+NAjF5DfG8hBU1MTmEymNfz/PKKplJwNSW4kxnA4HBAOh6G7u5vM7yN7KiE3I5cYGBiAVCoFra2tJSVtNhskEgkYGxsj85eI83/JHUdesAdrNBoIhULARjqdhvr6+pKSFosF8vk8jI+PM0m7SLFtyGXlQ3U6nbR1vb290NfXB/39/dDQ0LDudgcCAemL0O2+I0ruBLK4mXzbDMlkErLZLJurqjZkC6ICpL7LTzpLCZqvKV45I5IlC5rNZnC73aDX63kFI8gHNvf7/ZLg0NAQmf9CPDyCFuQLWTASiUgLulwuHrlFKsDKHzQ3N0vrxWIx9plTvG9wiSzQ1tYGPT090onlEDxN6/HfmNVqhUKhAHNzcyw2yVslnqvMvbe0cpyVxw0GA+RyOchkMiz2kDcPX9MEv4J8KlMuj3iRvchH5dW0vLwMCwsLLPYKMZUrZ0AuIR10uzPriBSRHM2xH/Stn0OsiLvU9WQ0GmF1dRXm5+dZ7B2ynbdd71zn7T1BBpF9iBnZQcuXA3HRk1ss9aXsdjsUi0WYnZ1lsc/ITt5t3k8ryJrsIZM0R+Unfhp5jLz51/a3tLRIpzgej7MYefu71FaTDtrCP0J0svhh5Fk5+en1eiXBaDTKYu+RRlFlbyv9uwW5yXO6fT6fJEjuVxpborsgtFG9y3v9sIaB9Ig09lSxK6rHRTX3Y1dXlyQYDAZZ7J5IuUNqmwcmSFsuwg2RgtNqBdvb25WC10XJNSqrAg/kol5ZWYHh4WEWuyVK8IiopnVkZASmpqbYPC3qd5yQKEGtVgsTExPgdDrJ/CuyW4TgqChB1gh7PB42HxQheEakoIIZEYKkdTpGc1EkR5FAJX91qI3aKGf8ATh4ueed9+0FAAAAAElFTkSuQmCC", 
      N: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACgAAAAoCAYAAACM/rhtAAADp0lEQVR42u2YX0hTYRTAdX9kTdQcbWr/ILEIU4ReQtZTDEHIsLeIEFR6EJdvIkKCQlMEFdlLrkFhGIQPZXNKkCDSmBb4b2YEmzWHkmCTba501HY653K/mKXi7m5jDzvwe7l3++7vnu9833e2tLRUpEJwSJJZ7glyM1nl7iCAjCWj3BVkOy8vjwR/IheTqd5akB/FxcWwtLQE+fn5JPk4GeQuI29pWuvq6mBzcxMoWltbgZ9qC/+ZhIcMMSCRkpISmJiYgOgIhULQ29sLBQUFJBlGHiDpiZJTITbKEGXqsNjY2IDa2lqWzSnkTCLkxhUKBVitVk5iYGAAqPbsdvuBokajkUm6kAv/S+464pTL5TA8PMw9uL29nT0YioqKIBgMHijZ3d0dLXlCTLHjyCMaXKvVwtzc3J86m5mZgcXFRVhYWIDp6WnY3d09dMorKyuZpFUsuRvIF6VSCZ2dnRAOhyGeWFlZgczMTCYZ12lDU2CigSoqKrgsCYlAIACRSGTPtebmZiZoFyqnQD7m5ORwW4Xb7RacMapRv9+/59ra2hrL4i/kkhDBbCTY398PTqcT0tPTufoSMp20R+7s7Pxzr6qqimVRLzSDHsoeLQKLxSKo9urr60Gn0+17r6uriwk+E3pKfCosLITc3Fzo6emJWW5oaIgTmJyc3Pf+6OgoE3wntA7dSAgxI35awazY19fXYWRkhFvVjY2N0NTUBGNjY2Cz2UCv10N5eTn38La2tgNfgBoKXvAzooxVTo48RMr46f6gUqm4RoCmJjs7mw2+g3xFvGyzLi0thZqaGhgfHz80w6urq0AbPn7nG6IW2q5Tf+eXyWRcHTY0NDCxOeQ2cg7JQu7R9erq6iOXgMfjgYyMDBorgJwUOs3n6QSRSCRhtVodXdSyqM8co6OL7m9tbR1Z0OVygVQqpfG2kVPxniZlfAv/HpFGXb/KFzmYzeaYFpHD4WAvTOWhEevYy4rK2gt6gEajgb6+vphXOa1uXtDD77uiNqqvaXBaxV6vV9AJQ90QL+j4a1biDiMNTP1dPGEymZjgGzHltDQonRDxBm3+vOBzMQVf0m8Mn88Xt6DBYGCCT8WSo5Xm6+joADEiqrt+JZbgNRpwfn5eFMHBwcHoTV+UX3t3qXHYr3USEsvLy1wbh+N+R06LIdhCp8XU1BSXxdnZWcHQbxoahxpiPou3xBC8T4PRW/NvLhj6Ph6fHGL+0XQWqeBrUUx0/JGZsH8dUpGKWOI32DG/8ZSL6t8AAAAASUVORK5CYII=", 
      p: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACgAAAAoCAYAAACM/rhtAAABYElEQVR42mNgGAWjYBSMgiEBRIA4D4iXA/EyIM4CYv7B4jhzIH4AxP/R8HUg1h5ox4kD8UssjoPhu0AsMJAObMDjOBjOH0gH7iLCgasG0oF7iXDguoF0YB8RDqwbSAeqAvEbPI57CsQyA52TS/E4MGWgHecNxA/xOPA2EDsMlONANcc/ItLgTyBOoqfDWIB4KhEOQ8ed9HCcKBBvgloICr3fQPwLR0j+g8r9RpJfTuuaRRiILYFYC4rVgTgQhwNBDnMFYg2oWm2oXro3IkLxRKvLYGjNzMPjwO6Bdhw7ED/B48BrQMw4kA70IyL32o62ZnAAXyLLv38DEYpyQPyChEL6HrT1TRegCMRXyahJTgOxJK0dFwDEz8hwHAzfB2K3gWhWkYrT6FlbkIupWsucpoEDd1LLcaxA/JYGDrxHrVqGDYg/08CBoCqSiRoOZIQWtKA040Ql7AJteo2CUTDoAQD3o0UpmCZENQAAAABJRU5ErkJggg==", 
      P: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACgAAAAoCAYAAACM/rhtAAACvUlEQVR42u2XT2iScRjHp6TpPNSWIW0RxpDCgQwRQ1DWcoYQZh0SEbzo7OBgsUN4i64RdutoeGosRoduJV29DEX8k4hYtpUzqIOEDJW9T88j7ztoIg189WfgFz4gr+/7+uH3vs/veZyammSSSSb5L6JGNpAt5DUSRs6Ni9wNpCqXy8FisYDZbAapVAp4rIgsspbTID9MJhMUCgUQkkqlQK/Xk2QFOc9S8OnMzAwcHBzAyZTLZVCpVCT5iKXgB5fLBf2yvLxMgm9YCn70eDx9BZ1OJwm+ZSn4QqvVAsdxPXKHh4eg0WhI8AlLQR3yMxgMQq1W64oS+/v74PV6Se47cpl1JT9GwO12Q7vdhmazCSsrKyRHrLGWu4N8Jbl6vX78ePf29sBut5NgGbnJSm4DN2QuEon0LZL19XWSbCGBUYqdQV5StwiFQlCpVKBUKkEul4NsNtuFPtMx2gt9Pp/wuJ+NQu4i8o5+UCKRcLOzsx2FQtGWyWQctTqlUtmFPtMx+o7OwfM5XnJr2J3lAmJB9DzXkPsksL293V05Ih6PkwyJOZDr/LmL/LUjHyIe4CpBo9E4fvdoy5menibJ1XGYZl4ZDIa/iqPT6cDCwgIJPmctdxb5Fg6HeyqYL45PiISl4F16+ROJRI/gzs6OUL02ptOMTqfrPtKToY4yNzfHdJpx0QrFYrG+G3U0GgV+ixn5Kl5B6jabDY6OjvoKtlotWFpaIsnP/PQ9klxFCvPz81CtVuFfKRaLQNsQXrOLXBq23D2kRnKZTAZOm2QyCWq1miS/ILeHOlY5HI5TrdzJUG+2Wq1CZT8UvVvQjTc3N2HQBAIBQVLULrNLQ6hYMRqNJPheLDkZ8ou6RT6fh3Q6PRD0/9nv9wuVLUqXkSO/af4jcMwaCOE+1CIRqRiCEn6jpXfmlkis8qPXJJOMff4AhKhv/Cht2GwAAAAASUVORK5CYII=", 
      q: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACgAAAAoCAYAAACM/rhtAAADfklEQVR42u2YX0hTURzH3dwG1WZjDSywCaIEPcjKaIRp0XL0kCIJhogkPoh76UkW4jCZoQ4jIinKIu0fJuvBUDEb9WDLiILUrSAK0wmF9WIR4XLz1znj3nF2Ovfa3L2jh/3gA17O957f957zO39mRkY60pEO2WJLAlptKo1pEH2IJcRLxAER7R6ED/ENcTvBj9pwuBBA8BmhZ+g2Iz5Q2gupMPiGSoqxMHS7GbqPqTB4hUr6CWEQqLt3lPZOKgzi6fQSSc+IaJsIHa7FbalaKOeJxHihKAV0TwjdjVSu5BfU1J1gaI5SmrcIhRTJ93F15kaYGO243n5QyV8zdE8pzW/EToYuG3EOcQ1xcD1zexG/iE7nENspTSljdWKOE5pD/6Dh6zlAfUSpmMHLjE5PUZrTAsmfE5pHAhon1VclQ3MvkU14jfFFtwSSY/Yjdom0P6T6MiPClOaSmEEj4hUhjiDOUhq/iIExxAORdlwyaqKvZm5a+Xa/QJ3GxSaEFeEhXnzMvYjP0p8iBtYjxNV0Njea5IfZELpEVvNW7kJAnrl9SZgj98M54nkZsWOjW46dkWBNApMkjmT2RFwv7yU2RBLkbj1JRZOMBpulOFlw4X6Vwdwyt2tIEldlMHhXyssBffCDwWAAq9UKDocDBgcHwefzgd/vh0AgAFNTUzA0NAQtLS1QVlYGRqORZbBSSoP48rmUlZUFdXV1MD4+DqFQCPiIRCKwuLgIs7OzMDMzA8FgEMLhcKx9dXUVvF4vNDQ0RD8M9fVdyunlY6KioiKWcGRkBOx2OxQVFYFOpwOlUhkbHfy3VqsFs9kMjY2NMDw8DCsrK9F3a2tr6XNbsriem5sL2KRer2fWlcVigeLiYmYbHv3y8nLIy8vDz/flMHgRG6yurgaNRhOXPCcnBwYGBmJT2t/fDyaTKU6TmZkJVVVVUFBQgJ9vyjKCeHRw9Pb2xiXPz8+HycnJmMHp6WkoLCyM03R0dETbbDabbCM4UVJSAm1tbaBSqZjTiKcQj7DQ1oJXPGdQ8hrEt5gvNTU14HK5oLOzE3p6euJwu93gdDqhtbUVuru7/2rv6uqC9vZ2qK+vl2UVH8M15PF4olvIwsICk/n5+ShC7fjd0dFRfgZOSmUO/xIbUygUoFaro1tIMvB9oD6fifxcTShwJ4e50+SIRPB9qdL/JEzH/x5/AACs1FXqy4cMAAAAAElFTkSuQmCC", 
      Q: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACgAAAAoCAYAAACM/rhtAAAEvUlEQVR42u1YW0isVRQ+at6TNAdPoYl3JRVTxBuaYRGBPshBTbylL1Io4uVgDwZJqKBGeMHIDMU0VErBB7UxEjWPIoqpRwMxDPKGN7TI+2W1v82/ZWb8NdSZoQc/+PCf2d+/9tp7r73WGh89esADHqAzWN5C+6I+HTNh/Jpxg3GcMfQGrT/jCOMW47e3XNSd8ZmzszM1NzdTUlISsc9rjNYyOgvGxdjYWGppaSEvLy9ov9CHg7/m5+cTsLS0hEnBYBnd6xibmpri2pKSEuh+14eDXzo6OlJtbS3FxcVh0j8YX74m7n6Ljo7mWnd3d2hb9OEgjvMnaefAj2/QfqiiQyza6uuifO7j40MREREkXRTDa3Q/BwcHU0BAAHTf6PMmj6Wnp9Pk5KTYnScymncwNjg4SHl5edDMMxpoY/JAxBljOaOjzDji7e+Kigoe/GFhYZh8UkY34OvryzUNDQ3QnDC+JqN7zFjCWM8Y/l/OBTAehIaGkre3N4wuMb6ioXkTO9Pf388n7+3tFbsYo6KJxHdtbW1cMzY2JqcR8Tzn4eFB4eHhZGhoeCLZvxZ1QUFB3Ojh4SEpFAoY/UBDk2NpaUkrKyskEBgYCN0zFc2Pnp6edHp6ysd3d3fJ1tYWmk80bMXC1tbWFtdFRUVB892NSdjNzY2Wl5dpfHycrKysLmRW1IwLooquri6xQ0GMnnhuampS04SEhGC8W8PWG6ampmcDAwO0vr5OCAn2Xc1NDioYJ8zMzMjIyAjic8ZPNTTPU1JS1CY/Pz8nPz8/6HsYf8AiT05O1DRZWVkiZIxVbD1FbLKjJQsLC4w/vyZO1WDO+Dbj9yo5rF96EbX0n6qqKtJER0eH0FJ9ff2V8cbGRowdSzH9WNpN8Q4W9i6j1W1u80toCBwcHAhBLNVcNAk0NDR0xYGzszNycnLisXZwcHBlfHp6mgwMDEQ+XHJxceF69rzH+OpdU85HLA6pp6eHMjMz+WqNjY0vEPRyqKmpodLSUtkxXDobGxtuIzk5mWcB6XPhfXIi4mUhJiaGT4KjQ229Dri1mrGnivj4eKqsrOTPiYmJcO5Pqeu5F3g9nZiY4IaPj4/p4uKC7oKjoyP+d35+Xhz3U21UFgTuZkZGBmkL2dnZIvYU2qq9XyFp7+3t3du5/f19sre3h4Ot2mwOeOFHWVMFkiuCHf1ebm4upaWlcebk5FB1dTX19fXR6uqq2jvDw8MitcRq00E0nxuFhYW0sLBAxcXF5O/vTyp5jN9IpA5XV1dR1i6JClFUVERzc3Ois/5Lm8croGRl6XJSFPeysjK+I9vb22q3F887Ozs0MjJC5eXlFBkZefmeZOOZLnrABuwSOpSNjQ3Z+EJNVSqVsmNoCDo7O8nOzg4OtuvCwSokbfR2Il0ILC4uUkJCwuUu4RmhoArsamtrK1lbW0PTqJMdFA6kpqaqTT47Oyvaek60WqOjo3LNgqBOdlBpYmJCBQUFtLa2JnuMdXV1vFKgu9HE5uYmvyjm5uY6iUF0Meu4FPcFFqGLW/we+sP29nZ+nOhM7sKZmRnq7u5GwwEn39eWc/gl1oPaCcNoLu9DYYPZ/OWGn6u3Aoy8JVWTKC1R2Hrh4Z+ED/i/418jpjudlF+5UQAAAABJRU5ErkJggg==", 
      r: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACgAAAAoCAYAAACM/rhtAAABzklEQVR42u2XPUvDUBSGDTRpiyCioDi46CAIgihCN1FJF6uOUhD1B4hLnV1EFxERB7VDB3Up1C/E2K5CBxdtQ6GIiBXcbC2Ig4h6PIEbKOGCtfce6JAXnukdzgPJPblpaHDjxo2busg2coYcMc6RGdZpyA5y6ujHWd+C7CMnjn5MpuADAg42WaciRU4fYX0b8sPp52UKXnEGbCA+pBUpcPol1ncjZU4/IVPwkjPAGnqPPCKfnL7I+ifki9OPyBRMcAaIMiRT8JBAsFem4KpkuXekQ6agH1mxT6OiKOD1ekHTtKrweDyVcreyH29lgtbLHw6HoVQqVU06nQZVVYHtQz/10r4JhUKQSqXAMIw/SSaTEIvFwOfzWYJT1HIqWxu1vnsL1ILWUn4REFymFuxiJ7BWwS1qwX7kW0DwgFpwWHD/GdSCk4KC19SCc4KCd4hCKRgRFHxGGikF1wQFy7K/wc7sCQp+ID2UgolAIACmaUI2m4VMJlMVuVwOotGoLdlHJTeLvOq6Dvl8/t/E43Fb8AJplynWhOxKvg9a/zB6Pd+mbQZkCJqEgtMybtIFQsFFUcFO5I1QcF1UcJBQzuJYVLCZnbZRAoLs+ubGTV3nF+nlg7kw+H6AAAAAAElFTkSuQmCC", 
      R: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACgAAAAoCAYAAACM/rhtAAADJUlEQVR42u2YXUhaYRjHs9I0aSwNpQ8pXLBYDcbWCCKyOVYXQ6Wr3Ywp1OXYjV5IH7sxB2FjLKltlzWhm/bFUK/bRbAIFyOIMWQGg4JqxZIUU589z+E1Rjd16n2hCx/4ccC/55yf57zveZ9jSUmxilWsYl2ICiKfkHeMz8hDlqmQV8jHY/l9luuQWeTDsfwuT8G4yWQCm80GfX19oNVqAT97wTIlst3c3Ax2ux2sViuoVCrK3Sw3IPnW1lZwOBzQ3d0NpaWllLt4Cn4ZGBiAQrW0tNAJniNqRI8kxsbGpCydToPBYKDcw/IryO7MzIyUJxIJKC8vp9zGUzBKv54qn89DfX09nWAX+Yn8QjJDQ0NSvrOzA2q1mvJtlq8j2enpaSlfXl6mjLjDU3Cebh1VLpeDqakpGBkZOWJ4eBgWFhak/ODgACYmJo6y0dFRaRuLxaScvscEb/MUDLW3twOPikajBcFrPAX9SqVSuhJ0i89aS0tL0NbWRnJJpJanoAbx0Wy0WCywuroKqVQK9vf3TySZTMLe3h5MTk4WxuY33rf3/+plgx+qqqpAo9GcCD2SaMtu6yz7sUIr1tnZCT6f79R4PB6oqKggQYdoOXoor4+Pj8sef0ajkQQfixakh/JWMBiUJXd4eAiNjY0k+FS0oJlmYCgUkn0FaanDfV+KFryB5MLhsGzBrq4uEnwrWtBCs3FxcVG2IDUSuG9EtKC9rKwM1tbWZAu6XC4S/Cpa0FlZWQmbm5uyBd1uNwn+QBQiBd01NTXSCiG3/H4/Cf5GtCIFn5nNZshms7IFqd1iLVqtSME3HR0dZ2oUIpEICaaRqyIF5/V6vTTgnU7nqRkcHISenp7CenxdlNwj5I9Op4OmpiZoaGiQBe3DBMOIkafYJeQ1Hby/vx82NjbO3A/Ozc1BdXU1SSaQe9y6aerjAoEAl46anqE0jtnVvMlD8DuNI54Vj8eBOnQ89gMenfTRKyWvymQyQJMNj/3kvIIm5K/X65Xa/JWVFS7Qq2ddXR0JBs4reIvGCv0TQGswbXmhUChI8P15BS+z2WYVQC9r34pVrAtd/wCkmK79XfCowgAAAABJRU5ErkJggg==", 
};
window.chessSet = chessSet;


const DEFAULT_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const base_style = `
            <style>
                :host {
                    display: inline-block;
                    max-width: 100%;
                    user-select: none;
                    touch-action: none;
                    --square-size: 60;
                    --sq: min(calc(var(--square-size) * 1px), calc((100vw - 74px) / 8));
                    --figure-size: calc(var(--sq) * 0.88);
                    --light-bg: aliceblue;
                    --dark-bg: steelblue;
                    --selected-bg: #aaffaa;
                }
            </style>
            `
const clock_style = `
            <style>
                .clock {
                    display: flex;
                    flex-direction: row;
                    align-items: center;
                    justify-content: center;
                    font-size: 2.5rem;
                    font-family: monospace;
                    font-weight: bold;
                    padding: 0.5rem;
                    border: solid 1px;
                    border-radius: 0.5rem;
                    margin-top: 1rem;
                    width: fit-content;
                    color: black;
                    background-color: whitesmoke;
                }
            </style>
            `
const board_style = `            
            <style>            
                #default-promotion-dialog {
                    padding: 0;
                }
                #promotion-dialog {
                    padding: 0;
                    border: none;
                    background: transparent; /* Para que solo se vean tus 4 squares */
                    margin: 0;               /* ¡CRUCIAL para que obedezca a top/left! */
                    position: fixed;         /* O absolute si el contenedor es el tablero */
                    z-index: 100;
                }
                .promotion-file {
                    display: flex;
                    flex-direction: column;
                    width: var(--sq);
                    min-width: var(--sq);
                    max-width: var(--sq);
                    height: calc(var(--sq) * 4);
                    min-height: calc(var(--sq) * 4);
                    max-height: calc(var(--sq) * 4);
                    border: solid 1px;
                    cursor: pointer;
                    z-index: 10;
                    box-shadow: 0 4px 10px rgba(0,0,0,0.5);                 
                }
                .promotion-file .square {
                    transition: background-color 0.2s ease;
                }                    
                .promotion-file .dark:hover {
                    background: var(--light-bg);
                }
                .promotion-file .light:hover {
                    background: var(--dark-bg);
                }
                dialog::backdrop {
                    background: rgba(0, 0, 0, 0.5); /* Oscurece el tablero al coronar */
                }                    
                .semi-transparent {
                    opacity: 0.4;
                }
                .soft {
                    margin: 0;
                    width: 20%;
                    max-width: 20%;
                    min-width: 20%;
                    height: 100%;
                    max-height: 100%;
                    min-height: 100%;
                    border: none;
                }
                .board {
                    display: flex;
                    flex-direction: column;
                    width: calc(var(--sq) * 8);
                    min-width: calc(var(--sq) * 8);
                    max-width: calc(var(--sq) * 8);
                    height: calc(var(--sq) * 8);
                    min-height: calc(var(--sq) * 8);
                    max-height: calc(var(--sq) * 8);
                    border: solid 1px;
                    margin: 0 auto;
                    box-sizing: content-box;
                }
                .rank {
                    display: flex;
                    flex-direction: row;
                    width: calc(var(--sq) * 8);
                    min-width: calc(var(--sq) * 8);
                    max-width: calc(var(--sq) * 8);
                    height: var(--sq);
                    min-height: var(--sq);
                    max-height: var(--sq);
                }
                .rank5 {
                    display: flex;
                    flex-direction: row;
                    width: calc(var(--sq) * 5);
                    min-width: calc(var(--sq) * 5);
                    max-width: calc(var(--sq) * 5);
                    height: var(--sq);
                    min-height: var(--sq);
                    max-height: var(--sq);
                    cursor: pointer;
                    overflow: hidden;
                }
                .rank5 .square {
                    border: none;

                }
                .rank5 .square:hover {
                    background-color: var(--light-bg);
                }
                .board-ctx-menu {
                    position: fixed;
                    z-index: 9999;
                    min-width: 210px;
                    padding: 0.55rem 0.65rem;
                    border-radius: 10px;
                    background: #1b2a22;
                    color: #f4f1e8;
                    border: 1px solid rgba(212, 175, 55, 0.45);
                    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.38);
                    font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
                    font-size: 0.86rem;
                    display: flex;
                    flex-direction: column;
                    gap: 0.45rem;
                    user-select: none;
                }
                .board-ctx-menu[hidden] {
                    display: none !important;
                }
                .board-ctx-row {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 0.5rem;
                }
                .board-ctx-row label {
                    display: inline-flex;
                    align-items: center;
                    gap: 0.4rem;
                    cursor: pointer;
                    font-weight: 500;
                }
                .board-ctx-select {
                    background: #122018;
                    color: #f4f1e8;
                    border: 1px solid rgba(212, 175, 55, 0.4);
                    border-radius: 6px;
                    padding: 0.22rem 0.45rem;
                    font-size: 0.84rem;
                    cursor: pointer;
                }
                .board-ctx-sep {
                    height: 1px;
                    background: rgba(255, 255, 255, 0.14);
                    margin: 0.1rem 0;
                }
                .board-ctx-btn {
                    width: 100%;
                    text-align: left;
                    background: transparent;
                    color: #f4f1e8;
                    border: 1px solid transparent;
                    border-radius: 6px;
                    padding: 0.35rem 0.5rem;
                    font-size: 0.85rem;
                    cursor: pointer;
                    display: flex;
                    align-items: center;
                    gap: 0.45rem;
                }
                .board-ctx-btn:hover {
                    background: rgba(212, 175, 55, 0.18);
                    border-color: rgba(212, 175, 55, 0.35);
                }
                .rank5 .square button {
                    cursor: pointer;
                    background-color: transparent;
                }
                .square {
                    position: relative;
                    display: flex;
                    flex-direction: column;
                    width: var(--sq);
                    min-width: var(--sq);
                    max-width: var(--sq);
                    height: var(--sq);
                    min-height: var(--sq);
                    max-height: var(--sq);
                    justify-content: center;
                    align-items: center;
                    font-size: var(--figure-size);
                }
                .square:has(img) {
                    cursor: pointer;
                }
                .square.selected {
                    background-color: var(--selected-bg);
                }
                .square.selected>img {
                    opacity: 0.95;
                }
                .figure {
                    width: var(--figure-size);
                    pointer-events: none; /* Crucial: el ratón debe "ver" el cuadrado debajo */
                    position: absolute;
                    z-index: 10;
                }                    
                .dark {
                    background-color: var(--dark-bg);
                }
                .light {
                    background-color: var(--light-bg);
                }
                .board-stage {
                    display: inline-flex;
                    flex-direction: column;
                    align-items: flex-end;
                    max-width: 100%;
                }
                .board-row-with-ranks {
                    display: flex;
                    flex-direction: row;
                    align-items: stretch;
                }
                .coord-ranks {
                    display: flex;
                    flex-direction: column;
                    width: 18px;
                    justify-content: space-around;
                    align-items: center;
                    font-family: system-ui, -apple-system, sans-serif;
                    font-size: 0.72rem;
                    font-weight: 600;
                    color: var(--coord-color, #6f6a61);
                    padding-right: 4px;
                    user-select: none;
                }
                .coord-ranks span {
                    height: var(--sq);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }
                .coord-files {
                    display: flex;
                    flex-direction: row;
                    width: calc(var(--sq) * 8);
                    height: 18px;
                    align-items: center;
                    font-family: system-ui, -apple-system, sans-serif;
                    font-size: 0.72rem;
                    font-weight: 600;
                    color: var(--coord-color, #6f6a61);
                    padding-top: 2px;
                    user-select: none;
                }
                .coord-files span {
                    width: var(--sq);
                    text-align: center;
                }
                .turn-rail {
                    width: calc(var(--sq) * 8);
                    height: 36px;
                    padding: 6px 0;
                    box-sizing: border-box;
                    display: flex;
                    justify-content: flex-end;
                    align-items: center;
                }
                .turn-slot {
                    width: var(--sq);
                    height: 100%;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }
                .turn-pawn {
                    width: 22px;
                    height: 22px;
                    padding: 2px;
                    border-radius: 50%;
                    background: var(--light-bg);
                    border: 1px solid var(--dark-bg);
                    object-fit: contain;
                    opacity: 0;
                    transform: scale(0.8);
                    transition: opacity 0.2s ease, transform 0.2s ease;
                    pointer-events: none;
                }
                .turn-pawn.is-active {
                    opacity: 1;
                    transform: scale(1);
                }
            </style>
            `;
const board_template = `            
            <div class="board-stage">
            <div class="turn-rail" aria-hidden="true">
                <div class="turn-slot">
                    <img class="turn-pawn" id="turn-pawn-top" src="${chessSet.p}" alt="">
                </div>
            </div>
            <div class="board-row-with-ranks">
            <div class="coord-ranks" id="coord-ranks" aria-hidden="true">
                <span>8</span><span>7</span><span>6</span><span>5</span><span>4</span><span>3</span><span>2</span><span>1</span>
            </div>
            <div class="board">
                <div class="rank">
                    <div class="square light"></div>
                    <div class="square dark"></div>
                    <div class="square light"></div>
                    <div class="square dark"></div>
                    <div class="square light"></div>
                    <div class="square dark"></div>
                    <div class="square light"></div>
                    <div class="square dark"></div>
                </div>
                <div class="rank">
                    <div class="square dark"></div>
                    <div class="square light"></div>
                    <div class="square dark"></div>
                    <div class="square light"></div>
                    <div class="square dark"></div>
                    <div class="square light"></div>
                    <div class="square dark"></div>
                    <div class="square light"></div>
                </div>
                <div class="rank">
                    <div class="square light"></div>
                    <div class="square dark"></div>
                    <div class="square light"></div>
                    <div class="square dark"></div>
                    <div class="square light"></div>
                    <div class="square dark"></div>
                    <div class="square light"></div>
                    <div class="square dark"></div>
                </div>
                <div class="rank">
                    <div class="square dark"></div>
                    <div class="square light"></div>
                    <div class="square dark"></div>
                    <div class="square light"></div>
                    <div class="square dark"></div>
                    <div class="square light"></div>
                    <div class="square dark"></div>
                    <div class="square light"></div>
                </div>
                <div class="rank">
                    <div class="square light"></div>
                    <div class="square dark"></div>
                    <div class="square light"></div>
                    <div class="square dark"></div>
                    <div class="square light"></div>
                    <div class="square dark"></div>
                    <div class="square light"></div>
                    <div class="square dark"></div>
                </div>
                <div class="rank">
                    <div class="square dark"></div>
                    <div class="square light"></div>
                    <div class="square dark"></div>
                    <div class="square light"></div>
                    <div class="square dark"></div>
                    <div class="square light"></div>
                    <div class="square dark"></div>
                    <div class="square light"></div>
                </div>
                <div class="rank">
                    <div class="square light"></div>
                    <div class="square dark"></div>
                    <div class="square light"></div>
                    <div class="square dark"></div>
                    <div class="square light"></div>
                    <div class="square dark"></div>
                    <div class="square light"></div>
                    <div class="square dark"></div>
                </div>
                <div class="rank">
                    <div class="square dark"></div>
                    <div class="square light"></div>
                    <div class="square dark"></div>
                    <div class="square light"></div>
                    <div class="square dark"></div>
                    <div class="square light"></div>
                    <div class="square dark"></div>
                    <div class="square light"></div>
                </div>
            </div>
            </div>
            <div class="coord-files" id="coord-files" aria-hidden="true">
                <span>a</span><span>b</span><span>c</span><span>d</span><span>e</span><span>f</span><span>g</span><span>h</span>
            </div>
            <div class="turn-rail" aria-hidden="true">
                <div class="turn-slot">
                    <img class="turn-pawn" id="turn-pawn-bottom" src="${chessSet.P}" alt="">
                </div>
            </div>
            </div>
            <dialog id="default-promotion-dialog">
                <div class="rank5">
                    <div class="square dark" value="" title="Automatic promotion: None">
                    </div>
                    <div class="square dark" value="Q" title="Automatic promotion: Queen">
                        <img class="figure" src="${chessSet.Q}" />
                    </div>
                    <div class="square dark" value="R" title="Automatic promotion: Rook">
                        <img class="figure" src="${chessSet.R}" />
                    </div>
                    <div value="B" class="square dark" title="Automatic promotion: Bishop">
                        <img class="figure" src="${chessSet.B}" />
                    </div>
                    <div value="N" class="square dark" title="Automatic promotion: Knight">
                        <img class="figure" src="${chessSet.N}" />
                    </div>
                </div>
            </dialog>
            <div class="board-ctx-menu" id="board-ctx-menu" hidden>
                <div class="board-ctx-row">
                    <label for="ctx-theme-select" id="ctx-lbl-theme">Board look</label>
                    <select id="ctx-theme-select" class="board-ctx-select"></select>
                </div>
                <div class="board-ctx-row">
                    <label for="ctx-flip-chk">
                        <input type="checkbox" id="ctx-flip-chk">
                        <span id="ctx-lbl-flipped">Flipped</span>
                    </label>
                </div>
                <div class="board-ctx-sep"></div>
                <button type="button" class="board-ctx-btn" id="ctx-save-pgn">&#128190; <span id="ctx-lbl-pgn">Save as PGN</span></button>
                <button type="button" class="board-ctx-btn" id="ctx-save-diagram">&#128444; <span id="ctx-lbl-diagram">Save as Diagram (PNG)</span></button>
            </div>
            <dialog id="promotion-dialog">
                <div class="promotion-file">
                    <div class="square dark" data-figure="Q">
                        <img class="figure" src="${chessSet.Q}" />
                    </div>
                    <div class="square dark" data-figure="R">
                        <img class="figure" src="${chessSet.R}" />
                    </div>
                    <div class="square dark" data-figure="B">
                        <img class="figure" src="${chessSet.B}" />
                    </div>
                    <div class="square dark" data-figure="N">
                        <img class="figure" src="${chessSet.N}" />
                    </div>
                </div>
            </dialog>

`
let ecocodes = [];
let ecocodes_sorted_by_mc_desc = [];
let move_counts = [];

// Load eco.json in the background so <chess-board> renders immediately once Wasm is ready
fetch(new URL("./eco.json", import.meta.url))
    .then((res) => (res.ok ? res.json() : []))
    .then((data) => {
        if (!Array.isArray(data)) return;
        ecocodes = data;
        ecocodes_sorted_by_mc_desc = [...ecocodes].sort((a, b) => b.move_count - a.move_count);
        const mcSet = new Set();
        for (const entry of ecocodes) mcSet.add(entry.move_count);
        move_counts = Array.from(mcSet).sort((n1, n2) => n2 - n1);
    })
    .catch((err) => {
        console.warn("Could not load eco.json:", err);
    });

const classifyGame = game => {
    if (!move_counts.length) return '';
    const maxseq = move_counts[0];
    const gamelen = chessModule._game_length(game) - 1;
    let startlen = Math.min(maxseq, gamelen);
    // console.log(`Longest sequence: ${maxseq} - Game length: ${gamelen} - Start at: ${startlen}`);
    while (startlen > 0) {
        while (!move_counts.includes(startlen)) startlen -= 1;
        let candidates = ecocodes.filter(eco => eco.move_count == startlen);
        for (let cand of candidates) {
            // let fenptr = chessModule.ccall("fen_by_number", "number", ["number", "number"], [game, startlen]);
            let fenptr = chessModule._fen_by_number(game, startlen);
            let fen = chessModule.UTF8ToString(fenptr);
            // chessModule.ccall("safe_free", null, ["number"], [fenptr]);
            chessModule._safe_free(fenptr);
            const isthis = fen === cand.fen;
            if (isthis) return cand.eco;
        }
        startlen -= 1;
    }
    return '';
}

class ChessBoard extends HTMLElement {

    static get modes() {
        return ["ANALYSIS", "VIEW", "PLAY", "SETUP"];
    }
            
    static get themes() { return {
        wood: {
            light: "#f0d9b5",
            dark: "#b58863",
            selected: "#f6eb8b"
        },
        green: {
            light: "#f5f5dc",
            dark: "seagreen",
            selected: "#aaffaa"
        },
        blue: {
            light: "aliceblue",
            dark: "steelblue",
            selected: "#aaaaff"
        },
        acqua: {
            light: "#dfdfdf",
            dark: "#56b6e2",
            selected: "cyan"
        },
        teal: {
            dark: "teal",
            light: "whitesmoke",
            selected: "#aaffaa"
        }
    };}

    static get assortedFens() { return {
        default: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        empty: '8/8/8/8/8/8/8/8 w KQkq - 0 1',
        troitzky: '8/8/p7/8/8/5nnk/8/7K w - - 0 1',
        pre_troitzky: '8/8/p7/8/4n3/5n1k/8/7K b - - 0 1',
        king_Gambit: 'rnbqkbnr/pppp1ppp/8/4p3/4PP2/8/PPPP2PP/RNBQKBNR b KQkq f3 0 2',
        ruy_Lopez: 'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3',
        italian: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
        french: 'rnbqkbnr/pppp1ppp/4p3/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
        sicilian: 'rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
        caro_Kan: 'rnbqkbnr/pp1ppppp/2p5/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
        king_Indian: 'rnbq1rk1/ppp2pbp/3p1np1/4p3/2PPP3/2N2N2/PP2BPPP/R1BQ1RK1 b - - 1 7',
        grunfeld: 'rnbqkb1r/ppp1pp1p/5np1/3p4/2PP4/2N5/PP2PPPP/R1BQKBNR w KQkq d6 0 4',
        orthodox: 'rnbqkb1r/ppp2ppp/4pn2/3p4/2PP4/2N5/PP2PPPP/R1BQKBNR w KQkq - 2 4',
        sicilian_Dragon: 'rnbqkb1r/pp2pp1p/3p1np1/8/3NP3/2N5/PPP2PPP/R1BQKB1R w KQkq - 0 6',
        semislav: 'rnbqkb1r/pp3ppp/2p1pn2/3p4/2PP4/2N2N2/PP2PPPP/R1BQKB1R w KQkq - 0 5',
        smothered: '4k3/4P3/3K4/8/8/8/8/8 w - - 1 50',
        helped_Mate: 'r1bqkbnr/pppnpppp/7P/3p4/8/8/PPPPPPP1/RNBQKBNR b KQkq - 0 3',
        knight_And_Bishop: '4k3/8/8/8/8/8/8/N3K2B w - - 0 1',
        mate_In_3: '3krn2/p1p1p3/3n4/2N2b1q/Q7/6p1/4P1P1/1R4K1 w - - 0 1',
        one_vs_All: '8/8/8/2p5/1pp5/brpp4/qpprpK1P/1nkbn3 w - - 0 50',
    };}

    static get unicodeFigures() { return {
        K: '&#9812;',
        Q: '&#9813;',
        R: '&#9814;',
        B: '&#9815;',
        N: '&#9816;',
        P: '&#9817;',
        k: '&#9818;',
        q: '&#9819;',
        r: '&#9820;',
        b: '&#9821;',
        n: '&#9822;',
        p: '&#9823;',
    };}
    
    constructor() {
        super();
        this.attachShadow({mode: 'open'});

        this._mode = this.constructor.modes[0];
        this._humanPlayer = 'w';
        this._scheduledMove = null;

        this._theme = 'blue';
        this._chessModule = chessModule; 
        this._currentPosition = 0;
        this._defaultPromotion = '';

        this._isDragging = false;
        this._selectedSquare = null;

        this._game = null;
        this._xor = 56;

        this._pointerStart = {x: 0, y: 0};
    }

    fromBinary(buffer) {
        this._chessModule.HEAPU8.set(new Uint8Array(buffer), this._game); // Inyectamos el nuevo juego en el heap
    }

    reset_game(fen=DEFAULT_FEN) {
        if (this._game) {
            chessModule._free_game(this._game);
        }
        this._game = chessModule.ccall("init_game", "number", ["string"], [fen]);
        this._currentPosition = 0;
        this.unselectSquare();
        this.showFigures();
    }

    _extractHeaders(pgnText) {
        const text = typeof pgnText === "string" ? pgnText : this.pgn;
        const headers = {};
        if (!text) return headers;
        const lines = text.split(/\r?\n/);
        for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) break;
            const m = trimmed.match(/^\[([A-Za-z0-9_]+)\s+"([^"]*)"\]$/);
            if (m) {
                headers[m[1]] = m[2];
            }
        }
        return headers;
    }

    _replaySanMove(san) {
        if (!san || typeof san !== "string") return false;
        let ok = chessModule.ccall("move", "number", ["number", "string"], [this._game, san]);
        if (ok) return true;
        // Retry without annotation glyphs (!?) and castling check/mate suffixes (O-O+, O-O#)
        let cleaned = san.trim().replace(/[!?]+$/g, "");
        if (/^(O-O-O|O-O|0-0-0|0-0)[+#]+$/i.test(cleaned)) {
            cleaned = cleaned.replace(/[+#]+$/, "");
        }
        if (cleaned && cleaned !== san) {
            ok = chessModule.ccall("move", "number", ["number", "string"], [this._game, cleaned]);
            if (ok) return true;
        }
        return false;
    }

    undo(plies = 1) {
        const total = this.length;
        if (total <= 0 || plies <= 0) return false;
        const target = Math.max(0, total - plies);

        // Preserve initial FEN, PGN headers, and SAN moves up to target
        const pos0 = chessModule._game_position(this._game, 0);
        const fenPtr = chessModule._position2fen(pos0);
        const initialFen = chessModule.UTF8ToString(fenPtr);
        chessModule._safe_free(fenPtr);

        const prevHeaders = this._extractHeaders();
        const movesToReplay = [];
        for (let i = 1; i <= target; i++) {
            const pos = chessModule._game_position(this._game, i);
            movesToReplay.push(chessModule.ccall("san_from_pos", "string", ["number"], [pos]));
        }

        chessModule._free_game(this._game);
        this._game = chessModule.ccall("init_game", "number", ["string"], [initialFen]);

        const skipOnUndo = new Set(["FEN", "SetUp", "PlyCount", "Result", "Termination", "ECO"]);
        for (const [tag, val] of Object.entries(prevHeaders)) {
            if (!skipOnUndo.has(tag) && val !== "") {
                this.setHeader(tag, val);
            }
        }

        for (const san of movesToReplay) {
            this._replaySanMove(san);
        }

        this.setHeader("ECO", this.eco);
        this._currentPosition = this.length;
        this.scheduledMove = null;
        this.unselectSquare();
        this.showFigures();
        this.dispatchEvent(new CustomEvent('positionchange', { detail: { position: this._currentPosition } }));
        return true;
    }

    exportState() {
        if (!this._game) return null;
        const pos0 = chessModule._game_position(this._game, 0);
        const fenPtr = chessModule._position2fen(pos0);
        const initialFen = chessModule.UTF8ToString(fenPtr);
        chessModule._safe_free(fenPtr);

        const moves = [];
        const total = this.length;
        for (let i = 1; i <= total; i++) {
            const pos = chessModule._game_position(this._game, i);
            moves.push(chessModule.ccall("san_from_pos", "string", ["number"], [pos]));
        }

        const headers = this._extractHeaders();
        const resignedCode = chessModule.ccall("resigned", "number", ["number"], [this._game]);
        let forfeited = "";
        if (headers.Termination && /^(Forfeit on time|timeout|time forfeit)/i.test(headers.Termination.trim())) {
            if (headers.Result === "0-1") forfeited = "w";
            else if (headers.Result === "1-0") forfeited = "b";
        }
        return {
            initialFen,
            moves,
            headers,
            white: headers.White || this.getHeader("White"),
            black: headers.Black || this.getHeader("Black"),
            resigned: resignedCode ? String.fromCharCode(resignedCode) : "",
            forfeited,
            currentPosition: this._currentPosition,
            flipped: this.flipped,
        };
    }

    importState(state) {
        if (!state || !state.initialFen) return false;
        if (this._game) chessModule._free_game(this._game);
        this._game = chessModule.ccall("init_game", "number", ["string"], [state.initialFen]);

        if (Array.isArray(state.moves)) {
            for (const san of state.moves) {
                this._replaySanMove(san);
            }
        }

        if (state.resigned === "w" || state.resigned === "b") {
            chessModule.ccall("resign", null, ["number", "number"], [this._game, state.resigned.charCodeAt(0)]);
        } else if (state.forfeited === "w" || state.forfeited === "b") {
            chessModule._forfeit_on_time(this._game, state.forfeited.charCodeAt(0));
        }

        const computedEco = this.eco;
        if (computedEco) {
            this.setHeader("ECO", computedEco);
        }

        // Restore all PGN headers (applied after moves so Result/Termination are preserved)
        const skipHeaders = new Set(["FEN", "SetUp", "PlyCount"]);
        const hdrs = state.headers && typeof state.headers === "object" ? state.headers : {};
        for (const [tag, val] of Object.entries(hdrs)) {
            if (skipHeaders.has(tag) || val === undefined || val === null || val === "") continue;
            if (tag === "ECO" && val === "?" && computedEco && computedEco !== "?") continue;
            this.setHeader(tag, String(val));
        }
        if (!hdrs.White && state.white) this.setHeader("White", state.white);
        if (!hdrs.Black && state.black) this.setHeader("Black", state.black);

        const maxPos = this.length;
        this._currentPosition = typeof state.currentPosition === "number"
            ? Math.max(0, Math.min(maxPos, state.currentPosition))
            : maxPos;
        this._xor = state.flipped ? 7 : 56;
        this.scheduledMove = null;
        this.unselectSquare();
        this.showFigures();
        return true;
    }

    uciToSan(uci) {
        if (!this._game || !uci) return uci || "";
        const tmp = chessModule.ccall("init_game", "number", ["string"], [this.fen]);
        if (!tmp) return uci;
        let san = uci;
        try {
            const ok = chessModule.ccall("move", "number", ["number", "string"], [tmp, uci]);
            if (ok) {
                const pos = chessModule._game_position(tmp, 1);
                san = chessModule.ccall("san_from_pos", "string", ["number"], [pos]) || uci;
            }
        } finally {
            chessModule._free_game(tmp);
        }
        return san;
    }

    render() {
        this.shadowRoot.innerHTML = `${base_style}${board_style}${board_template}`;
    }

    choosePromotion() {
        const dialog = this.defaultPromotionWindow;
        const squares = dialog.querySelectorAll('.square');
        for (let sq of squares) {
            const value = sq.getAttribute('value');
            if (value === this.defaultPromotion) {
                // sq.style.background = this.selectedBg;
                sq.classList.toggle('selected', true);
            } else {
                // sq.style.background = this.darkBg;
                sq.classList.toggle('selected', false);
            }
            let img = sq.querySelector('img');
            if (this.activeColor === 'b') {
                if (img) img.src = chessSet[value.toLowerCase()];
            } else {
                if (img) img.src = chessSet[value.toUpperCase()];
            }
        }
        const that = this;
        const onClick = ev => {
            const value = ev.currentTarget.getAttribute('value');
            console.log(`Value: ${value}`);
            that.defaultPromotion = value;
            dialog.close(value);
            removeHandlers();    
        }
        const removeHandlers = () => squares.forEach(sq => sq.removeEventListener('click', onClick))
        squares.forEach(sq => sq.addEventListener('click', onClick, {capture: true, once: true}))
        dialog.showModal();
    }

    showFigures() {
        // let squares = this.shadowRoot.querySelectorAll('.square');
        let squares = this.squares;
        let figures = this.piecePlacement;
        for (let n = 0; n < 64; n++) {
            let number = n ^ this._xor;
            let san = chessModule.ccall("sq2san", "string", ["number"], [number]);
            squares[n].setAttribute('data-order', number);
            squares[n].setAttribute('data-san', san);
            squares[n].setAttribute('data-figure', figures[number]);
            squares[number].innerHTML = '';
            if (figures[n] !== '0') {
                let img = document.createElement('img');
                img.src = chessSet[figures[n]];
                img.classList.add('figure');
                squares[number].appendChild(img);
            }
        }
        this.updateTurnIndicator();
    }

    updateTurnIndicator() {
        const flipped = this.flipped;

        const ranksEl = this.shadowRoot?.querySelector('#coord-ranks');
        if (ranksEl) {
            const rankLabels = flipped
                ? ['1', '2', '3', '4', '5', '6', '7', '8']
                : ['8', '7', '6', '5', '4', '3', '2', '1'];
            const spans = ranksEl.querySelectorAll('span');
            for (let i = 0; i < 8 && i < spans.length; i++) {
                spans[i].textContent = rankLabels[i];
            }
        }
        const filesEl = this.shadowRoot?.querySelector('#coord-files');
        if (filesEl) {
            const fileLabels = flipped
                ? ['h', 'g', 'f', 'e', 'd', 'c', 'b', 'a']
                : ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
            const spans = filesEl.querySelectorAll('span');
            for (let i = 0; i < 8 && i < spans.length; i++) {
                spans[i].textContent = fileLabels[i];
            }
        }

        const topPawn = this.shadowRoot?.querySelector('#turn-pawn-top');
        const bottomPawn = this.shadowRoot?.querySelector('#turn-pawn-bottom');
        if (!topPawn || !bottomPawn) return;

        if (!this._game || this.defined) {
            topPawn.classList.remove('is-active');
            bottomPawn.classList.remove('is-active');
            return;
        }

        const ac = this.activeColor;
        const showTop = (ac === 'b' && !flipped) || (ac === 'w' && flipped);
        const src = ac === 'b' ? chessSet.p : chessSet.P;

        if (showTop) {
            topPawn.src = src;
            topPawn.classList.add('is-active');
            bottomPawn.classList.remove('is-active');
        } else {
            bottomPawn.src = src;
            bottomPawn.classList.add('is-active');
            topPawn.classList.remove('is-active');
        }
    }

    isEmpty(sq) {
        // const number = parseInt(sq.dataset.order);
        // return this.piecePlacement[number] === '0';
        return sq.dataset.figure === '0';
    }

    isWhite(sq) {
        return ['K', 'Q', 'R', 'B', 'N', 'P'].includes(sq.dataset.figure);
    }

    isBlack(sq) {
        return ['k', 'q', 'r', 'b', 'n', 'p'].includes(sq.dataset.figure);
    }

    connectedCallback() {
        this.render();
        this.reset_game(DEFAULT_FEN);
        const that = this;
        this.boundOnDblClick = this.onDblClick.bind(this);
        this.boundOnContextMenu = this.onContextMenu.bind(this);
        this.boundCloseCtxMenu = this.closeContextMenu.bind(this);
        this.boundOnDocKeyDown = (ev) => {
            if (ev.key === 'Escape') this.closeContextMenu();
        };
        this.boundOnPointerDown = this.onPointerDown.bind(this);
        this.boundOnPointerMove = this.onPointerMove.bind(this);
        this.boundOnPointerUp = this.onPointerUp.bind(this);

        const boardDiv = this.shadowRoot.querySelector('div.board');
        boardDiv.addEventListener('dblclick', that.boundOnDblClick);
        boardDiv.addEventListener('contextmenu', that.boundOnContextMenu);
        this.setupContextMenu();
        window.addEventListener('pointerdown', that.boundCloseCtxMenu);
        window.addEventListener('keydown', that.boundOnDocKeyDown);
        this.squares.forEach(sq => {
            // sq.addEventListener('click', that.boundOnClick);
            sq.addEventListener('pointerdown', that.boundOnPointerDown);
            sq.addEventListener('pointermove', that.boundOnPointerMove);
            sq.addEventListener('pointerup', that.boundOnPointerUp);
        });
        const connectedEvent = new CustomEvent('connected');
        this.dispatchEvent(connectedEvent);
    }

    disconnectedCallback() {
        const that = this;
        const boardDiv = this.shadowRoot.querySelector('div.board');
        if (boardDiv) {
            boardDiv.removeEventListener('dblclick', that.boundOnDblClick);
            boardDiv.removeEventListener('contextmenu', that.boundOnContextMenu);
        }
        window.removeEventListener('pointerdown', that.boundCloseCtxMenu);
        window.removeEventListener('keydown', that.boundOnDocKeyDown);
        this.squares.forEach(sq => {
            // sq.removeEventListener('click', that.boundOnClick);
            sq.removeEventListener('pointerdown', that.boundOnPointerDown);
            sq.removeEventListener('pointermove', that.boundOnPointerMove);
            sq.removeEventListener('pointerup', that.boundOnPointerUp);
        });
        console.log("ChessBoard closed.");
    }

    setupContextMenu() {
        const menu = this.shadowRoot.querySelector('#board-ctx-menu');
        if (!menu) return;
        const themeSel = menu.querySelector('#ctx-theme-select');
        const flipChk = menu.querySelector('#ctx-flip-chk');
        const btnPgn = menu.querySelector('#ctx-save-pgn');
        const btnDiagram = menu.querySelector('#ctx-save-diagram');

        // Apply optional localized labels from data-ctx-* attributes
        const lblTheme = menu.querySelector('#ctx-lbl-theme');
        const lblFlip = menu.querySelector('#ctx-lbl-flipped');
        const lblPgn = menu.querySelector('#ctx-lbl-pgn');
        const lblDiagram = menu.querySelector('#ctx-lbl-diagram');
        if (lblTheme && this.dataset.ctxTheme) lblTheme.textContent = this.dataset.ctxTheme;
        if (lblFlip && this.dataset.ctxFlipped) lblFlip.textContent = this.dataset.ctxFlipped;
        if (lblPgn && this.dataset.ctxSavePgn) lblPgn.textContent = this.dataset.ctxSavePgn;
        if (lblDiagram && this.dataset.ctxSaveDiagram) lblDiagram.textContent = this.dataset.ctxSaveDiagram;

        themeSel.replaceChildren();
        for (const name of Object.keys(this.constructor.themes)) {
            const opt = document.createElement('option');
            opt.value = name;
            opt.textContent = name.charAt(0).toUpperCase() + name.slice(1);
            themeSel.appendChild(opt);
        }

        // Prevent clicks inside menu from triggering window pointerdown close
        menu.addEventListener('pointerdown', (ev) => ev.stopPropagation());

        themeSel.addEventListener('change', (ev) => {
            const next = ev.target.value;
            this.theme = next;
            this.dispatchEvent(new CustomEvent('boardthemechange', {
                detail: { theme: next },
                bubbles: true,
                composed: true,
            }));
        });

        flipChk.addEventListener('change', (ev) => {
            this.flipped = Boolean(ev.target.checked);
            this.dispatchEvent(new CustomEvent('flipchange', {
                detail: { flipped: this.flipped },
                bubbles: true,
                composed: true,
            }));
        });

        btnPgn.addEventListener('click', () => {
            this.closeContextMenu();
            this.savePgn();
        });

        btnDiagram.addEventListener('click', () => {
            this.closeContextMenu();
            this.saveDiagram();
        });
    }

    onContextMenu(ev) {
        ev.preventDefault();
        const menu = this.shadowRoot.querySelector('#board-ctx-menu');
        if (!menu) return;
        const themeSel = menu.querySelector('#ctx-theme-select');
        const flipChk = menu.querySelector('#ctx-flip-chk');
        if (themeSel) themeSel.value = this.theme || 'wood';
        if (flipChk) flipChk.checked = this.flipped;

        menu.hidden = false;
        const rect = menu.getBoundingClientRect();
        const x = Math.min(ev.clientX, Math.max(8, window.innerWidth - rect.width - 8));
        const y = Math.min(ev.clientY, Math.max(8, window.innerHeight - rect.height - 8));
        menu.style.left = `${x}px`;
        menu.style.top = `${y}px`;
    }

    closeContextMenu() {
        const menu = this.shadowRoot?.querySelector('#board-ctx-menu');
        if (menu && !menu.hidden) {
            menu.hidden = true;
        }
    }

    savePgn(filename) {
        const pgnText = this.pgn || '';
        if (!pgnText) return false;
        let name = filename;
        if (!name) {
            const w = (this.getHeader('White') || 'White').replace(/[^a-zA-Z0-9_-]+/g, '_');
            const b = (this.getHeader('Black') || 'Black').replace(/[^a-zA-Z0-9_-]+/g, '_');
            name = `${w}_vs_${b}.pgn`;
        }
        const blob = new Blob([pgnText], { type: 'application/x-chess-pgn;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        return true;
    }

    async saveDiagram(filename = 'chess-diagram.png') {
        const sqSize = 64;
        const pad = 26;
        const boardPx = sqSize * 8;
        const canvas = document.createElement('canvas');
        canvas.width = boardPx + pad * 2;
        canvas.height = boardPx + pad * 2;
        const ctx = canvas.getContext('2d');
        if (!ctx) return false;

        const themeColors = this.constructor.themes[this.theme] || this.constructor.themes.wood;
        const lightColor = themeColors.light;
        const darkColor = themeColors.dark;

        // Frame background
        ctx.fillStyle = '#1b2a22';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const flipped = this.flipped;
        const figures = this.piecePlacement;
        const imagePromises = [];

        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                const isLight = (row + col) % 2 === 0;
                const x = pad + col * sqSize;
                const y = pad + row * sqSize;
                ctx.fillStyle = isLight ? lightColor : darkColor;
                ctx.fillRect(x, y, sqSize, sqSize);

                const idx = row * 8 + col;
                const boardSq = idx ^ this._xor;
                const piece = figures[boardSq];
                if (piece && piece !== '0' && chessSet[piece]) {
                    imagePromises.push(new Promise((resolve) => {
                        const img = new Image();
                        img.onload = () => {
                            ctx.drawImage(img, x + 3, y + 3, sqSize - 6, sqSize - 6);
                            resolve();
                        };
                        img.onerror = () => resolve();
                        img.src = chessSet[piece];
                    }));
                }
            }
        }

        // Board border
        ctx.strokeStyle = '#d4af37';
        ctx.lineWidth = 2;
        ctx.strokeRect(pad - 1, pad - 1, boardPx + 2, boardPx + 2);

        // Coordinates
        ctx.fillStyle = '#f4f1e8';
        ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const files = flipped ? ['h', 'g', 'f', 'e', 'd', 'c', 'b', 'a'] : ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
        const ranks = flipped ? ['1', '2', '3', '4', '5', '6', '7', '8'] : ['8', '7', '6', '5', '4', '3', '2', '1'];
        for (let i = 0; i < 8; i++) {
            ctx.fillText(files[i], pad + i * sqSize + sqSize / 2, pad + boardPx + pad / 2);
            ctx.fillText(ranks[i], pad / 2, pad + i * sqSize + sqSize / 2);
        }

        await Promise.all(imagePromises);

        const dataUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        return true;
    }

    attributeChangedCallback(name, oldValue, newValue) {
        console.log(`Attribute ${name} has changed from ${oldValue} to ${newValue}`);
        if (name == 'board-theme') {
             this.theme = newValue;
             return;
        }
        this.style.setProperty(`--${name}`, newValue);
    }

    static get observedAttributes() {
        return ['square-size', 'dark-bg', 'light-bg', 'selected-bg', 'board-theme'];
    }

    getAttribute(name) {
        if (name == 'board-theme') return this.theme;
        if (this.constructor.observedAttributes.includes(name)) {
            // console.log(`Returning an observed attribute: ${name}`);
            let value = this.style.getPropertyValue(`--${name}`);
            if (!value) {
                switch(name) {
                    case 'dark-bg':
                        this.style.setProperty(`--${name}`, 'steelblue');
                        return 'steelblue';
                    case 'light-bg':
                        this.style.setProperty(`--${name}`, 'aliceblue');
                        return 'aliceblue';
                    case 'selected-bg':
                        this.style.setProperty(`--${name}`, '#aaffaa');
                        return '#aaffaa';
                    case 'square-size':
                        this.style.setProperty(`--${name}`, '60');
                        return '60';
                }
            } else {
                return value;
            }
        } else {
            return super.getAttribute(name);
        }
    }

    get humanPlayer() { return this._humanPlayer;}
    set humanPlayer(newVal) {
        if (['w', 'b'].includes(newVal)) {
            this._humanPlayer = newVal;
        } else {
            throw new Error(`Invalid human player: ${newVal}. Valid values are 'w' and 'b'.`);
        }
    }

    get mode() {
        return this._mode;
    }
    set mode(newVal) {
        if (this.constructor.modes.includes(newVal.toUpperCase())) {
            this._mode = newVal.toUpperCase();
        } else {            
            throw new Error(`Invalid mode: ${newVal.toUpperCase()}. Valid modes are: ${this.constructor.modes.join(', ')}`);
        }
    }

    get canUseUI() {
        if (this.defined) return false;
        if (this.mode === 'VIEW' || this.mode === 'SETUP') return false;
        // if (this.mode === 'PLAY' && this.humanPlayer !== this.activeColor) return false;
        return true;
    }

    canMoveFrom(sq) {
        if (!this.canUseUI) return false;
        if (this.isEmpty(sq)) return false;
        if (this.mode === 'ANALYSIS') return true;
        if (this.mode === 'PLAY') {
            if (this.humanPlayer === 'w' && this.isBlack(sq)) return false;
            if (this.humanPlayer === 'b' && this.isWhite(sq)) return false;
        }
        return true;
    }

    get theme() { return this._theme;}
    set theme(newval) {
        if (newval in this.constructor.themes) {
            this._theme = newval;
            this.darkBg = this.constructor.themes[newval].dark;
            this.lightBg = this.constructor.themes[newval].light;
            if ('selected' in this.constructor.themes[newval]) {
                this.selectedBg = this.constructor.themes[newval].selected;
            }
        }
    }

    get possibleMovesCount() {
        const pos = chessModule._game_position(this._game, this._currentPosition); 
        return chessModule._possibleMovesCount(pos);
    }

    get promotionWindow() {return this.shadowRoot.querySelector('#promotion-dialog');}

    get defaultPromotionWindow() {return this.shadowRoot.querySelector('#default-promotion-dialog');}

    get defaultPromotion() {return this._defaultPromotion;}
    set defaultPromotion(newval = '') {
        if (!newval) return this._defaultPromotion = '';
        if ('QqRrBbNn'.indexOf(newval) === -1) throw new Error(`'${newval}' is an invalid value for a promotion figure.`);
        this._defaultPromotion = newval.toUpperCase();
    }

    get flipFactor() {return this._xor;}

    get squareSize() {
        // return this.style.getPropertyValue('--square-size');
        return parseInt(this.getAttribute('square-size'));
    }
    set squareSize(newVal) {
        this.style.setProperty('--square-size', newVal);
    }

    get selectedBg() {
        // return this.style.getPropertyValue('--selected-bg');
        return this.getAttribute('selected-bg');
    }
    set selectedBg(newVal) {
        this.style.setProperty('--selected-bg', newVal);
    }

    get darkBg() {
        // return this.style.getPropertyValue('--dark-bg');
        return this.getAttribute('dark-bg');
    }
    set darkBg(newVal) {
        this.style.setProperty('--dark-bg', newVal);
    }

    get lightBg() {
        // return this.style.getPropertyValue('--light-bg');
        return this.getAttribute('light-bg');
    }
    set lightBg(newVal) {
        this.style.setProperty('--light-bg', newVal);
    }
   
    get piecePlacement() {
        // return chessModule.ccall("piece_placement_by_number", "string", ["number", "number"], [this._game, this._currentPosition]);
        const ppptr = chessModule._piece_placement_by_number(this._game, this._currentPosition);
        const ppstr = chessModule.UTF8ToString(ppptr);
        chessModule._safe_free(ppptr);
        return ppstr;
    }

    get length() {
        return chessModule.ccall("game_length", "number", ["number"], [this._game]) - 1;
    }

    get scheduledMove() {
        return this._scheduledMove;
    }
    set scheduledMove(newVal) {
        this._scheduledMove = newVal;
    }

    schedule(lan) {
        if (!this.canUseUI) return false;
        this._scheduledMove = lan;
        return true;
    }

    get defined() {
        return !!chessModule._is_defined(this._game);
    }

    get result() {
        return chessModule.ccall("get_result_string", "string", ["number"], [this._game]);
    }

    get checkmate() {
        return !!chessModule._checkmate(this._game);
    }

    get draw() {
        return !!chessModule._is_draw(this._game);
    }

    get stalemate() {
        return !!chessModule._stalemate(this._game);
    }

    get lowmaterial() {
        return !!chessModule._lowmaterial(this._game);
    }

    get threeFoldRepetition() {
        return !!chessModule._is_threefold_repetition(this._game);
    }

    get fiveFoldRepetition() {
        return !!chessModule._is_fivefold_repetition(this._game);
    }

    get fiftyMovesRule() {
        return !!chessModule._is_50_moves_rule(this._game);
    }

    get seventyfiveMovesRule() {
        return !!chessModule._is_75_moves_rule(this._game);
    }

    get san() {
        return chessModule.ccall("san_by_number", "string", ["number", "number"], [this._game, this._currentPosition]);
    }

    get fen() {
        // return "FEN"
        const fenptr = chessModule._fen_by_number(this._game, this._currentPosition);
        const fenstr = chessModule.UTF8ToString(fenptr);
        chessModule._safe_free(fenptr);
        return fenstr;
    }

    get pgn() {
        // return chessModule.ccall("to_pgn", "string", ["number"], [this._game]);
        const pgnptr = chessModule._to_pgn(this._game);
        const pgnstr = chessModule.UTF8ToString(pgnptr);
        chessModule._safe_free(pgnptr);
        return pgnstr;
    }

    get eco() {
        // return chessModule.ccall("classify_game", "string", ["number"], [this._game]);
        // return "?"
        return this.length == 0 ? "?" : classifyGame(this._game);
    }

    get moves() {
        return chessModule.ccall("game_moves", "string", ["number"], [this._game]);
    }

    get flipped() {
        return this._xor === 56 ? false : true;
    }
    set flipped(newVal) {
        this._xor = !!newVal ? 7 : 56;
        this.showFigures();
    }
    flip() {
        this._xor = this._xor === 7 ? 56 : 7;
        this.showFigures();
    }

    get activeColor() {
        return String.fromCharCode(chessModule._activeColor(this._game));
    }

    get squares() {
        return this.shadowRoot.querySelectorAll('.board .square');
    }
    get reason() {
        if (this.defined) {
            if (this.checkmate) {
                return 'Checkmate';
            } else if (this.draw) {
                if (this.stalemate) {
                    return 'Stalemate';
                } else if (this.lowmaterial) {
                    return 'Low material';
                } else if (this.fiveFoldRepetition) {
                    return 'Fivefold repetition';
                } else if (this.threeFoldRepetition) {
                    return 'Threefold repetition';
                } else if (this.seventyfiveMovesRule) {
                    return '75 moves rule';
                }  else if (this.fiftyMovesRule) {
                    return '50 moves rule';
                } else {
                    return 'Draw by agreement';
                }
            } else {
                const term = (this.getHeader("Termination") || "").trim();
                const isTimeout =
                    /timeout|forfeit on time|time forfeit/i.test(term) ||
                    !!(chessModule._timedout && chessModule._timedout(this._game));
                if (isTimeout) {
                    if (this.result === "1-0") {
                        return 'Black forfeits on time';
                    } else if (this.result === "0-1") {
                        return 'White forfeits on time';
                    }
                    return term || 'Forfeit on time';
                }
                if (this.result === "1-0") {
                    return 'Black resigns';
                } else {
                    return 'White resigns';
                }
            }
        }
        return "";
    }

    get status() {
        return  `${this.san} ${this.result} ${this.reason}`;
    }

    get currentPosition() {return this._currentPosition;}
    set currentPosition(newval) {
        if (newval < 0) newval = 0;
        if (newval > this.length) newval = this.length;
        this._currentPosition = newval;
        this.showFigures();
        const eventChangePosition = new CustomEvent('positionchange', {detail: {position: this._currentPosition}});
        this.dispatchEvent(eventChangePosition);
    }

    get boundingRect() {
        return this.shadowRoot.querySelector('.board').getBoundingClientRect();
    }

    getHeader(header) {
        return chessModule.ccall("get_game_header", "string", ["number", "string"], [this._game, header]);
    }

    setHeader(header, value) {
        chessModule.ccall("set_game_header", null, ["number", "string", "string"], [this._game, header, value]);
        return this.getHeader(header);
    }

    goTo(n) {
        this.currentPosition = n;
    }

    goFirst(n) {
        this.goTo(0);
    }

    goLast(n) {
        this.goTo(this.length);
    }

    goNext(n) {
        this.goTo(this.currentPosition + 1);
    }

    goPrev(n) {
        this.goTo(this.currentPosition - 1);
    }

    resign(colour) {
        if (this.defined) return false;
        if (colour === 'w' || colour === 'b') {
            chessModule._resign(this._game, colour.charCodeAt(0));
        } else {
            throw new Error(`Invalid colour: ${colour}. Valid values are 'w' and 'b'.`);
        }
        this.updateTurnIndicator();
        const eventResign = new CustomEvent('resign', {detail: {player: colour}});
        this.dispatchEvent(eventResign);
        return true;
    }

    forfeitOnTime(colour) {
        if (this.defined) return false;
        if (colour === 'w' || colour === 'b') {
            chessModule._forfeit_on_time(this._game, colour.charCodeAt(0));
        } else {
            throw new Error(`Invalid colour: ${colour}. Valid values are 'w' and 'b'.`);
        }
        this.updateTurnIndicator();
        const eventTimeout = new CustomEvent('timeout', {detail: {player: colour}});
        this.dispatchEvent(eventTimeout);
        return true;
    }
    selectSquare(sq) {
        if (sq) {
            this._selectedSquare = sq;
            sq.classList.add('selected');
        }
    }

    unselectSquare(sq) {
        this._selectedSquare = null;
        if (sq) { 
            sq.classList.remove('selected');
        } else {
            for (let squ of this.squares) squ.classList.remove('selected'); 
        }
    }

    onPointerDown(e) {
        if (this.canUseUI === false) {
            this.unselectSquare();
            return;
        }
        const square = e.currentTarget;
        if (!this._selectedSquare &&!this.canMoveFrom(square)) {
            // this.unselectSquare();
            return;
        }

        // console.log(`Pointer down on square '${square.dataset.san}'`);
        
        if (!this._selectedSquare) {
            if (this.isEmpty(square)) { return;
            // if (this.isEmpty(square) || 
            //     (this.isBlack(square) && this.activeColor == 'w') ||
            //     (this.isWhite(square) && this.activeColor == 'b')) {
            //     return;
            } else {
                this._isDragging = true;
                this.selectSquare(square);
                const piece = square.querySelector('.figure');
                // console.info(piece);
                if (piece) {
                    // 1. Obtenemos la posición de la pieza en la pantalla
                    const rect = piece.getBoundingClientRect();
                    piece.style.zIndex = '1000';

                    // 2. Guardamos la distancia relativa (offset)
                    this._pointerStart = {
                        x: e.clientX,
                        y: e.clientY
                    };
                }
                return;
            }
        } else {
            if (this._selectedSquare === square) {
                this.unselectSquare(this._selectedSquare);
                this._isDragging = false;
                return;
            }
        }
    }

    onPointerMove(e) {
        if (!this._isDragging) return;

        const piece = this._selectedSquare.querySelector('.figure');
        const boardRect = this.getBoundingClientRect(); // El rectángulo de tu componente

        // Restamos la posición del tablero y el offset inicial
        const x = e.clientX - this._pointerStart.x;
        const y = e.clientY - this._pointerStart.y;

        piece.style.transform = `translate(${x}px, ${y}px)`;
    }

    async onPointerUp(e) {
        this._isDragging = false;

        if (this.canUseUI === false) {
            this.unselectSquare();
            return;
        }
        const square = e.currentTarget;
        // console.log(`Pointer up on square '${square.dataset.san}'`);
                
        if (!this._selectedSquare) {
            this.showFigures();
            return;
        } else if (this._selectedSquare === square) {
            this.showFigures();
            return;
        } else {
            let ucimove = `${this._selectedSquare.dataset.san}${square.dataset.san}`;
            if (this.isPromotion(this._selectedSquare, square)) {
                const promotion = await this.getPromotion(square);
                ucimove += promotion;
            }

            if ((this.isBlack(this._selectedSquare) && this.activeColor == 'w') ||
                (this.isWhite(this._selectedSquare) && this.activeColor == 'b')) {
                this.scheduledMove = ucimove;
                this.unselectSquare();
                this.showFigures();
                this.selectSquare(square);
                return;
            }
            const bMoved = await this.move(ucimove);
            // console.log(`Movement ${ucimove} ${bMoved ? "succeeded." : "did not succeed..."}`);
            return;
        }
    }

    onDblClick(ev) {
        ev.preventDefault();
        this.flip();
        return false;
    }

    isPromotion(sq1, sq2) {
        const origFigure = sq1.dataset.figure;
        if (origFigure !== 'p' && origFigure !== 'P') return false;
        const origSquare = parseInt(sq1.dataset.order);
        const destSquare = parseInt(sq2.dataset.order);
        if (origFigure === 'p') {
            if (origSquare >= 8 && origSquare <= 15) {
                return (destSquare === (origSquare - 7)) || 
                (destSquare === (origSquare - 8)) || 
                (destSquare === (origSquare - 9));
            } else {
                return false;
            }
        } else {
            if (origSquare >= 48 && origSquare <= 55) {
                return (destSquare === (origSquare + 7)) || 
                (destSquare === (origSquare + 8)) || 
                (destSquare === (origSquare + 9));
            } else {
                return false;
            }
        }
    }

    async getPromotion(destSq) {
        const color = this.isBlack(this._selectedSquare) ? 'b' : 'w';
        return this._defaultPromotion.length ? this._defaultPromotion : await this.getPromotionPiece(destSq, color);
    }

    async getPromotionPiece(destSq, color) {
        const dialog = this.promotionWindow;
        const promoSquares = dialog.querySelectorAll('.square');
        
        // 1. Determinar el tema (claro u oscuro) basado en la casilla destino
        const isDark = destSq.classList.contains('dark');
        
        // 2. Preparar los cuadrados del diálogo
        promoSquares.forEach(sq => {
            // Sincronizamos el color de fondo
            sq.classList.toggle('dark', isDark);
            sq.classList.toggle('light', !isDark);

            // Inyectamos la imagen correspondiente
            const pieceType = sq.dataset.figure;
            const key = color === 'w' ? pieceType.toUpperCase() : pieceType.toLowerCase();
            // sq.innerHTML = `<img src="${chessSet[key]}" class="figure">`;
            sq.querySelector('img').src = chessSet[key];
        });

        // 3. Lógica booleana para determinar la dirección
        // Si corona blanco y NO está invertido -> hacia abajo (top)
        // Si corona negro e invertido -> hacia abajo (top)
        // En los otros dos casos -> hacia arriba (bottom)
        const isWhite = (color === 'w');
        const shouldGoDown = (!isWhite && !this.flipped) || (isWhite && this.flipped);
        // console.log(`DEBUG: shouldGoDown = ${shouldGoDown}`);
        // Reseteamos estilos previos para evitar conflictos
        dialog.style.top = 'auto';
        dialog.style.bottom = 'auto';

        // 4. Posicionamiento sobre la casilla
        const rect = destSq.getBoundingClientRect();
        // console.log(`DEBUG: square(${destSq.dataset.san}) rect = ${JSON.stringify(rect)}`);
        dialog.style.position = 'fixed';
        dialog.style.margin = '0';
        dialog.style.left = `${rect.left}px`;
        if (shouldGoDown) {
            dialog.style.bottom = `${window.innerHeight - (rect.top + rect.height)}px`;
            dialog.querySelector('.promotion-file').style.flexDirection = 'column-reverse';
            // console.log(`DEBUG: dialog.style.bottom = ${dialog.style.bottom}`);
        } else {
            dialog.style.top = `${rect.top}px`;
            dialog.querySelector('.promotion-file').style.flexDirection = 'column';
            // console.log(`DEBUG: dialog.style.top = ${dialog.style.top}`);
        }
        return new Promise((resolve) => {
            // Bloqueador de escape persistente para esta sesión
            const onCancel = (e) => e.preventDefault();
            dialog.addEventListener('cancel', onCancel);

            let downSquare = null;
            const onPointerDown = (ev) => {
                downSquare = ev.target.closest('.square');
            };
            const onPointerCancel = () => {
                downSquare = null;
            };

            const cleanup = () => {
                dialog.removeEventListener('cancel', onCancel);
                dialog.removeEventListener('pointerdown', onPointerDown, true);
                dialog.removeEventListener('pointercancel', onPointerCancel, true);
                dialog.removeEventListener('click', onClick, true);
            };

            const onClick = (ev) => {
                const square = ev.target.closest('.square');
                // Ignore synthetic click fired immediately after the touch
                // pointerup that opened this dialog (no pointerdown inside yet).
                if (!downSquare && ev.detail !== 0) {
                    ev.preventDefault();
                    ev.stopPropagation();
                    return;
                }
                if (square && (downSquare === square || ev.detail === 0)) {
                    cleanup();
                    dialog.close(square.dataset.figure);
                } else {
                    downSquare = null;
                }
            };

            // Escuchamos el clic (el evento 'close' resolverá la promesa)
            dialog.addEventListener('pointerdown', onPointerDown, true);
            dialog.addEventListener('pointercancel', onPointerCancel, true);
            dialog.addEventListener('click', onClick, true);

            dialog.addEventListener('close', () => {
                cleanup();
                resolve(dialog.returnValue || '');
            }, { once: true });

            dialog.showModal();
        });
    }

    async move(san) {
        if (this.defined) return false;
        const activeColor = this.activeColor;
        const bMoved = chessModule.ccall("move", "number", ["number", "string"], [this._game, san]);
        if (!!bMoved) {
            this._currentPosition = this.length;
            this.setHeader("ECO", this.eco);
            let evObject = {detail: {status: this.status, moveString: san, 
                defined: this.defined, player: activeColor, nextTurn: this.activeColor}, 
                bubbles: true, composed: true};
            const moveEvent = new CustomEvent('move', evObject);
            this.dispatchEvent(moveEvent);
            if (this.scheduledMove) {
                const scheduled = this.scheduledMove;
                this.scheduledMove = null;
                setTimeout(() => this.move(scheduled), 10);
            }
        } else {
            const customErrorEvent = new CustomEvent('moveError', {detail: {
                moveString: san
            }, bubbles: true, composed: true});
            this.dispatchEvent(customErrorEvent);;
        }
        if (!this._isDragging) {
            this.unselectSquare();
        }
        this.showFigures();
        return !!bMoved;
    }
}

window.customElements.define('chess-board', ChessBoard);


class ChessClock extends HTMLElement {
    constructor() {
        super();
        this._player = 'w'; // 'w' o 'b'
        this.attachShadow({mode: 'open'});
        this.reset();
    }

    static get observedAttributes() {
        return ['player', 'time-left', 'increment'];
    }

    attributeChangedCallback
    (name, oldValue, newValue) {
        console.log(`ChessClock: Attribute ${name} changed from ${oldValue} to ${newValue}`);
        if (name === 'player') {
            this.player = newValue;
        } else if (name === 'time-left') {
            this.timeLeft = parseInt(newValue);
        } else if (name === 'increment') {
            this.increment = parseInt(newValue);
        }
    }

    get active() {
        return !!this._timeoutId;
    }
    start() {
        const that = this;
        const clearTimeoutFunc = () => {
            console.log(`DEBUG: Time's up for player ${that.player}!`);
            clearTimeout(that._timeoutId);
            that._timeoutId = null;
            that.timeLeft = 0;
            that.renderTime();
            that.emitTimeout();
        }
        const timeoutFunc = () => {
            if (that.timeLeft > 0) {
                that.timeLeft--;
                that.renderTime();
                that._timeoutId = setTimeout(timeoutFunc, 1000);
                return;
            }
            console.log(`DEBUG: End of the road for player ${that.player}!`);
            clearTimeoutFunc();
        };
        that._timeoutId = setTimeout(timeoutFunc, 1000);
    }

    stop() {
        clearTimeout(this._timeoutId);
        this._timeoutId = null;
        this.renderTime();
    }
    
    reset() {
        if (this._timeoutId) {
            clearTimeout(this._timeoutId);
        }
        this._timeoutId = null;
        this._timeLeft = 300; // Segundos
        this._increment = 0; // Incremento por movimiento en segundos
    }

    emitTimeout() {
        const timeoutEvent = new CustomEvent('timeout', {detail: {player: this.player}, bubbles: true, composed: true});
        this.dispatchEvent(timeoutEvent);
    }

    get player() {
        return this._player;
    }
    set player(newVal) {
        if (['w', 'b'].includes(newVal)) {
            this._player = newVal;
            // this.renderTime();
        } else {
            throw new Error(`Invalid player: ${newVal}. Valid values are 'w' and 'b'.`);
        }
    }   

    get timeLeft() {
        return this._timeLeft;
    }
    set timeLeft(newVal) {
        this._timeLeft = newVal;
        this.renderTime();
    }

    get increment() {
        return this._increment;
    }
    set increment(newVal) {
        this._increment = newVal;
    }   

    renderTime() {
        const minutes = Math.floor(this.timeLeft / 60).toString().padStart(2, '0');
        const seconds = (this.timeLeft % 60).toString().padStart(2, '0');
        this.shadowRoot.querySelector('.clock span').textContent = `${minutes}:${seconds}`;
    }

    render() {
        this.shadowRoot.innerHTML = `${base_style}${clock_style}
            <div class="clock">
                <span>
                    ${Math.floor(this.timeLeft / 60).toString().padStart(2, '0')}
                    :
                    ${(this.timeLeft % 60).toString().padStart(2, '0')}
                </span>
            </div>
        `;
    }

    connectedCallback() {
        this.render();
        // Escuchar el evento global de movimiento
        document.addEventListener('move', (e) => this.handleMove(e));
    }

    handleMove(ev) {
        return;
        const nextTurn = ev.detail.turn; // 'w' o 'b'
        if (nextTurn === this.getAttribute('player')) {
            this.start();
        } else {
            this.stop();
        }
    }

}

window.customElements.define('chess-clock', ChessClock);