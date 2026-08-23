import loginHeroDark from "../../../assets/login/login-hero-dark.png";
import loginHeroLight from "../../../assets/login/login-hero-light.png";

const LoginHero = () => {
  return (
    <>
      <img
        draggable={false}
        src={loginHeroLight}
        alt=""
        aria-hidden="true"
        className="w-full h-auto block dark:hidden"
      />
      <div className="hidden dark:flex items-center justify-center -mx-3 -my-4 px-3 py-4 rounded-[2rem] bg-[radial-gradient(ellipse_65%_65%_at_50%_42%,rgba(59,130,246,0.30),rgba(99,102,241,0.14)_40%,transparent_72%)]">
        <img
          draggable={false}
          src={loginHeroDark}
          alt=""
          aria-hidden="true"
          className="w-full h-auto"
        />
      </div>
    </>
  );
};

export default LoginHero;
